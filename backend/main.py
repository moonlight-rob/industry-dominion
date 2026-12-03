import base64
import binascii
import hashlib
import json
import logging
import os
import re
import secrets
import time
from datetime import datetime, timedelta, timezone
from html import escape

import httpx
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import game as rules
import online
import shop
from cards import CARDS, DECKS, MAX_USER_DECKS, deck_problem
from db import (
    JWT_SECRET,
    Friendship,
    Match,
    OwnedItem,
    User,
    UserDeck,
    as_utc,
    engine,
    passed_since,
    user_from_token,
)
from online import router, run_ticker

ph = PasswordHasher()
# для несуществующего логина всё равно проверяем пароль, чтобы ответ шёл столько же времени
# и по скорости нельзя было понять, есть такой игрок или нет
DUMMY_HASH = ph.hash("dummy-password-1")
# ник: буквы (и русские), цифры, _ и -. без пробелов и html
USERNAME_PATTERN = re.compile(r"^[A-Za-zА-Яа-яЁё0-9_-]{3,32}$")

# письма через Resend. нет ключа - только в лог
RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "")
MAIL_FROM = os.environ.get("MAIL_FROM", "Industry Dominion <noreply@card-game.white-blue.uk>")
SITE_URL = os.environ.get("SITE_URL", "http://localhost:5173")

VERIFY_LINK_LIFETIME = timedelta(hours=24)  # ссылка из письма
RESET_LINK_LIFETIME = timedelta(hours=1)  # сброс - короче
RESEND_PAUSE = timedelta(seconds=60)  # 1 письмо в минуту
ONLINE_WINDOW = timedelta(minutes=2)  # заходил недавно - в сети

# защита от перебора пароля. счётчики в памяти, после рестарта обнуляются
LOGIN_WINDOW = timedelta(minutes=15)
ACCOUNT_FAIL_LIMIT = 5  # ошибок на один аккаунт
IP_FAIL_LIMIT = 20  # с одного ip больше: в универе вся группа за одним ip
failed_logins: dict[str, list[datetime]] = {}

# логгер uvicorn, видно в docker compose logs
log = logging.getLogger("uvicorn.error")


if not RESEND_API_KEY:
    log.warning("RESEND_API_KEY не задан: письма не отправляются, ссылки будут в логе")

# run_ticker запускает таймеры матчей вместе с сервером
app = FastAPI(lifespan=run_ticker)
# игра по сети: /api/ws
app.include_router(router)


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=32)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    login: str  # логин или email
    password: str


class VerifyIn(BaseModel):
    token: str


class ResendIn(BaseModel):
    login: str  # логин или email


class ResetPasswordIn(BaseModel):
    token: str
    password: str = Field(min_length=8, max_length=128)


class ChangeEmailIn(BaseModel):
    password: str
    new_email: EmailStr


class UsernameIn(BaseModel):
    username: str


def make_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "iat": int(now.timestamp()),
        "exp": now + timedelta(days=7),
        # версия: после смены пароля растёт, и все старые токены сразу недействительны
        "ver": user.token_version,
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def get_user(db: Session, authorization: str) -> User:
    # кто прислал запрос. нет токена/протух - 401
    user = user_from_token(db, authorization.removeprefix("Bearer "))
    if not user:
        raise HTTPException(401, "Нужна авторизация")
    # любой запрос = был в сети
    user.last_seen_at = datetime.now(timezone.utc)
    db.commit()
    return user


def password_problem(password: str) -> str | None:
    # длину уже проверил pydantic
    has_letter = any(char.isalpha() for char in password)
    has_digit = any(char.isdigit() for char in password)
    if not has_letter or not has_digit:
        return "Пароль должен содержать хотя бы одну букву и одну цифру"
    return None


def recent_fails(key: str) -> int:
    # старые ошибки выкидываем, считаем свежие
    fresh = [moment for moment in failed_logins.get(key, []) if not passed_since(moment, LOGIN_WINDOW)]
    if fresh:
        failed_logins[key] = fresh
    else:
        failed_logins.pop(key, None)
    return len(fresh)


def client_ip(request: Request) -> str:
    # за cloudflare настоящий ip в заголовке, иначе адрес соединения
    ip = request.headers.get("cf-connecting-ip")
    if ip:
        return ip
    if request.client:
        return request.client.host
    return "unknown"


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def find_user(db: Session, login: str) -> User | None:
    return db.scalar(
        select(User).where(or_(User.username == login, User.email == login.lower()))
    )


def new_verify_link(user: User) -> str:
    # новая ссылка убивает старую
    token = secrets.token_urlsafe(32)
    user.verify_token_hash = hash_token(token)
    user.verify_sent_at = datetime.now(timezone.utc)
    return f"{SITE_URL}/verify?token={token}"


def send_email(email: str, subject: str, html: str, link: str):
    if not RESEND_API_KEY:
        log.warning("Письмо для %s не отправлено (нет ключа). Ссылка: %s", email, link)
        return

    # фоновая задача, ответ уже ушёл - только лог
    try:
        response = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
            json={"from": MAIL_FROM, "to": [email], "subject": subject, "html": html},
            timeout=10,
        )
    except httpx.HTTPError as error:
        log.error("Resend недоступен: %s", error)
        return
    if response.status_code >= 400:
        log.error("Resend не принял письмо: %s %s", response.status_code, response.text)


def send_verify_email(email: str, username: str, link: str):
    html = f"""
    <p>Оператор <b>{escape(username)}</b>, ваш терминал почти готов.</p>
    <p>Подтвердите почту, чтобы войти в Industry Dominion:</p>
    <p><a href="{link}">Подтвердить почту</a></p>
    <p>Ссылка действует 24 часа. Если вы не регистрировались, просто удалите это письмо.</p>
    """
    send_email(email, "Подтверждение почты - Industry Dominion", html, link)


def send_reset_email(email: str, username: str, link: str):
    html = f"""
    <p>Оператор <b>{escape(username)}</b>, кто-то запросил сброс пароля.</p>
    <p><a href="{link}">Задать новый пароль</a></p>
    <p>Ссылка действует 1 час. Если это были не вы, просто удалите письмо,
    пароль останется прежним.</p>
    """
    send_email(email, "Сброс пароля - Industry Dominion", html, link)


def free_abandoned_accounts(db: Session, username: str, email: str):
    # неподтверждённых старше суток удаляем, логин/почта свободны
    candidates = db.scalars(
        select(User).where(or_(User.username == username, User.email == email))
    )
    for user in candidates:
        if not user.email_verified and passed_since(
            user.verify_sent_at, VERIFY_LINK_LIFETIME
        ):
            db.delete(user)
    db.commit()


@app.post("/api/register")
def register(data: RegisterIn, background: BackgroundTasks):
    if not USERNAME_PATTERN.match(data.username):
        raise HTTPException(422, "Логин: 3-32 символа, буквы, цифры, _ и -")
    problem = password_problem(data.password)
    if problem:
        raise HTTPException(422, problem)
    email = data.email.lower()
    with Session(engine) as db:
        free_abandoned_accounts(db, data.username, email)
        user = User(
            username=data.username,
            email=email,
            password_hash=ph.hash(data.password),
        )
        link = new_verify_link(user)
        db.add(user)
        try:
            db.commit()
        except IntegrityError:
            raise HTTPException(409, "Логин или email уже заняты")

    # без подтверждения почты токена нет
    background.add_task(send_verify_email, email, data.username, link)
    return {"email": email}


@app.post("/api/login")
def login(data: LoginIn, request: Request):
    with Session(engine) as db:
        user = find_user(db, data.login)
        # логин и email одного аккаунта считаем вместе
        if user:
            account_key = f"user:{user.id}"
        else:
            account_key = f"login:{data.login.lower()}"
        ip_key = f"ip:{client_ip(request)}"
        if recent_fails(account_key) >= ACCOUNT_FAIL_LIMIT or recent_fails(ip_key) >= IP_FAIL_LIMIT:
            raise HTTPException(429, "Слишком много неудачных попыток. Подождите 15 минут")

        try:
            if not user:
                # тратим столько же времени, сколько на настоящую проверку, и отказываем
                ph.verify(DUMMY_HASH, data.password + "x")
                raise VerifyMismatchError
            ph.verify(user.password_hash, data.password)
        except VerifyMismatchError:
            now = datetime.now(timezone.utc)
            failed_logins.setdefault(account_key, []).append(now)
            failed_logins.setdefault(ip_key, []).append(now)
            raise HTTPException(401, "Неверный логин или пароль")
        failed_logins.pop(account_key, None)
        # про почту - только после верного пароля
        if not user.email_verified:
            raise HTTPException(403, "Почта не подтверждена. Проверьте письмо")
        return {"token": make_token(user), "username": user.username, "email": user.email}


@app.post("/api/verify-email")
def verify_email(data: VerifyIn):
    with Session(engine) as db:
        user = db.scalar(
            select(User).where(User.verify_token_hash == hash_token(data.token))
        )
        if not user:
            raise HTTPException(400, "Ссылка неверная или уже использована")
        if passed_since(user.verify_sent_at, VERIFY_LINK_LIFETIME):
            raise HTTPException(400, "Ссылка устарела. Отправьте письмо ещё раз")

        user.email_verified = True
        user.verify_token_hash = None  # одноразовая
        db.commit()
        # сразу логиним
        return {"token": make_token(user), "username": user.username, "email": user.email}


@app.post("/api/resend-verification")
def resend_verification(data: ResendIn, background: BackgroundTasks):
    with Session(engine) as db:
        user = find_user(db, data.login)
        # нет аккаунта / уже подтверждён - молчим
        if not user or user.email_verified:
            return {"ok": True}
        if not passed_since(user.verify_sent_at, RESEND_PAUSE):
            raise HTTPException(429, "Письмо уже отправлено. Повторить можно через минуту")

        link = new_verify_link(user)
        db.commit()
        background.add_task(send_verify_email, user.email, user.username, link)
        return {"ok": True}


@app.post("/api/forgot-password")
def forgot_password(data: ResendIn, background: BackgroundTasks):
    with Session(engine) as db:
        user = find_user(db, data.login)
        # ответ всегда одинаковый, чтобы не проверяли чужие почты
        if not user:
            return {"ok": True}
        if not passed_since(user.reset_sent_at, RESEND_PAUSE):
            raise HTTPException(429, "Письмо уже отправлено. Повторить можно через минуту")

        token = secrets.token_urlsafe(32)
        user.reset_token_hash = hash_token(token)
        user.reset_sent_at = datetime.now(timezone.utc)
        db.commit()
        link = f"{SITE_URL}/reset-password?token={token}"
        background.add_task(send_reset_email, user.email, user.username, link)
        return {"ok": True}


@app.post("/api/reset-password")
def reset_password(data: ResetPasswordIn):
    problem = password_problem(data.password)
    if problem:
        raise HTTPException(422, problem)
    with Session(engine) as db:
        user = db.scalar(
            select(User).where(User.reset_token_hash == hash_token(data.token))
        )
        if not user:
            raise HTTPException(400, "Ссылка неверная или уже использована")
        if passed_since(user.reset_sent_at, RESET_LINK_LIFETIME):
            raise HTTPException(400, "Ссылка устарела. Запросите сброс ещё раз")

        user.password_hash = ph.hash(data.password)
        user.reset_token_hash = None  # одноразовая
        # секунды, как iat
        user.password_changed_at = datetime.now(timezone.utc).replace(microsecond=0)
        user.token_version += 1  # все старые входы (и чужие, если украли токен) - всё
        # раз письмо дошло - почта живая
        user.email_verified = True
        user.verify_token_hash = None
        db.commit()
        return {"token": make_token(user), "username": user.username, "email": user.email}


@app.get("/api/me")
def me(authorization: str = Header(default="")):
    with Session(engine) as db:
        user = get_user(db, authorization)
        # /api/me дёргается при каждом заходе - продлеваем токен ещё на 7 дней
        return {"username": user.username, "email": user.email, "token": make_token(user)}


# --- смена почты ---


def send_change_email(email: str, username: str, link: str):
    html = f"""
    <p>Оператор <b>{escape(username)}</b>, вы меняете почту в Industry Dominion.</p>
    <p><a href="{link}">Подтвердить новую почту</a></p>
    <p>Ссылка действует 24 часа. Если это были не вы, просто удалите письмо.</p>
    """
    send_email(email, "Смена почты - Industry Dominion", html, link)


@app.post("/api/change-email")
def change_email(
    data: ChangeEmailIn, background: BackgroundTasks, authorization: str = Header(default="")
):
    new_email = data.new_email.lower()
    with Session(engine) as db:
        user = get_user(db, authorization)
        try:
            ph.verify(user.password_hash, data.password)
        except VerifyMismatchError:
            raise HTTPException(403, "Неверный пароль")
        if new_email == user.email:
            raise HTTPException(400, "Это и так ваша почта")
        if db.scalar(select(User).where(User.email == new_email)):
            raise HTTPException(409, "Эта почта уже занята")
        if not passed_since(user.email_change_sent_at, RESEND_PAUSE):
            raise HTTPException(429, "Письмо уже отправлено. Повторить можно через минуту")

        token = secrets.token_urlsafe(32)
        user.pending_email = new_email
        user.email_change_token_hash = hash_token(token)
        user.email_change_sent_at = datetime.now(timezone.utc)
        db.commit()
        link = f"{SITE_URL}/confirm-email?token={token}"
        background.add_task(send_change_email, new_email, user.username, link)
        return {"email": new_email}


@app.post("/api/confirm-email")
def confirm_email(data: VerifyIn):
    with Session(engine) as db:
        user = db.scalar(
            select(User).where(User.email_change_token_hash == hash_token(data.token))
        )
        if not user or not user.pending_email:
            raise HTTPException(400, "Ссылка неверная или уже использована")
        if passed_since(user.email_change_sent_at, VERIFY_LINK_LIFETIME):
            raise HTTPException(400, "Ссылка устарела. Запросите смену ещё раз")

        user.email = user.pending_email
        user.pending_email = None
        user.email_change_token_hash = None  # одноразовая
        try:
            db.commit()
        except IntegrityError:
            # пока шло письмо, почту занял кто-то другой
            raise HTTPException(409, "Эта почта уже занята")
        return {"email": user.email}


# --- игроки и друзья ---


def is_online(user: User) -> bool:
    return not passed_since(user.last_seen_at, ONLINE_WINDOW)


def find_by_name(db: Session, username: str) -> User:
    user = db.scalar(select(User).where(User.username == username, User.email_verified))
    if not user:
        raise HTTPException(404, "Игрок не найден")
    return user


def find_friendship(db: Session, first_id: int, second_id: int) -> Friendship | None:
    # заявка могла уйти в любую сторону
    return db.scalar(
        select(Friendship).where(
            or_(
                and_(Friendship.from_id == first_id, Friendship.to_id == second_id),
                and_(Friendship.from_id == second_id, Friendship.to_id == first_id),
            )
        )
    )


def friend_status(db: Session, me: User, other: User) -> str:
    # me / friends / outgoing / incoming / none
    if me.id == other.id:
        return "me"
    friendship = find_friendship(db, me.id, other.id)
    if not friendship:
        return "none"
    if friendship.accepted:
        return "friends"
    if friendship.from_id == me.id:
        return "outgoing"
    return "incoming"


def count_results(db: Session, user_id: int, with_bot: bool) -> tuple[int, int]:
    # (матчей, побед). with_bot - бои с ботом, иначе только с людьми
    mine = or_(Match.player_id == user_id, Match.opponent_id == user_id)
    if with_bot:
        mode_filter = Match.mode == "bot"
    else:
        mode_filter = Match.mode != "bot"
    won = or_(
        and_(Match.player_id == user_id, Match.winner == "player"),
        and_(Match.opponent_id == user_id, Match.winner == "opponent"),
    )
    total = db.scalar(select(func.count()).select_from(Match).where(mine, mode_filter))
    wins = db.scalar(select(func.count()).select_from(Match).where(mine, mode_filter, won))
    return total or 0, wins or 0


@app.get("/api/users/{username}")
def user_profile(username: str, authorization: str = Header(default="")):
    with Session(engine) as db:
        me_user = get_user(db, authorization)
        user = find_by_name(db, username)
        matches, wins = count_results(db, user.id, with_bot=False)
        bot_matches, bot_wins = count_results(db, user.id, with_bot=True)
        return {
            "username": user.username,
            "elo": user.elo,
            "created_at": as_utc(user.created_at).isoformat(),
            "online": is_online(user),
            "matches": matches,
            "wins": wins,
            "bot_matches": bot_matches,
            "bot_wins": bot_wins,
            "friend_status": friend_status(db, me_user, user),
            "frame": user.frame,
            "avatar_version": user.avatar_version if user.avatar else 0,
        }


@app.get("/api/leaderboard")
def leaderboard(authorization: str = Header(default="")):
    with Session(engine) as db:
        get_user(db, authorization)
        users = db.scalars(
            select(User).where(User.email_verified).order_by(User.elo.desc(), User.id).limit(100)
        )
        result = []
        for user in users:
            matches, wins = count_results(db, user.id, with_bot=False)
            result.append(
                {"username": user.username, "elo": user.elo, "matches": matches, "wins": wins}
            )
        return result


@app.get("/api/friends")
def friends_list(authorization: str = Header(default="")):
    with Session(engine) as db:
        me_user = get_user(db, authorization)
        rows = db.scalars(
            select(Friendship).where(
                or_(Friendship.from_id == me_user.id, Friendship.to_id == me_user.id)
            )
        )
        friends, incoming, outgoing = [], [], []
        for row in rows:
            other_id = row.to_id if row.from_id == me_user.id else row.from_id
            other = db.get(User, other_id)
            if row.accepted:
                friends.append(
                    {"username": other.username, "elo": other.elo, "online": is_online(other)}
                )
            elif row.to_id == me_user.id:
                incoming.append(other.username)
            else:
                outgoing.append(other.username)
        friends.sort(key=lambda friend: friend["username"].lower())
        return {"friends": friends, "incoming": incoming, "outgoing": outgoing}


@app.post("/api/friends/request")
def friend_request(data: UsernameIn, authorization: str = Header(default="")):
    with Session(engine) as db:
        me_user = get_user(db, authorization)
        other = find_by_name(db, data.username.strip())
        if other.id == me_user.id:
            raise HTTPException(400, "Нельзя добавить самого себя")

        friendship = find_friendship(db, me_user.id, other.id)
        if friendship and friendship.accepted:
            raise HTTPException(409, "Вы уже друзья")
        if friendship and friendship.from_id == me_user.id:
            raise HTTPException(409, "Заявка уже отправлена")
        if friendship:
            # он уже звал нас - просто принимаем
            friendship.accepted = True
            db.commit()
            return {"status": "friends"}

        db.add(Friendship(from_id=me_user.id, to_id=other.id))
        db.commit()
        return {"status": "outgoing"}


@app.post("/api/friends/accept")
def friend_accept(data: UsernameIn, authorization: str = Header(default="")):
    with Session(engine) as db:
        me_user = get_user(db, authorization)
        other = find_by_name(db, data.username)
        friendship = find_friendship(db, me_user.id, other.id)
        if not friendship or friendship.accepted or friendship.to_id != me_user.id:
            raise HTTPException(404, "Заявка не найдена")
        friendship.accepted = True
        db.commit()
        return {"status": "friends"}


@app.post("/api/friends/remove")
def friend_remove(data: UsernameIn, authorization: str = Header(default="")):
    # и удалить из друзей, и отклонить/отозвать заявку
    with Session(engine) as db:
        me_user = get_user(db, authorization)
        other = find_by_name(db, data.username)
        friendship = find_friendship(db, me_user.id, other.id)
        if friendship:
            db.delete(friendship)
            db.commit()
        return {"status": "none"}


@app.get("/api/notifications")
def notifications(authorization: str = Header(default="")):
    # шапка спрашивает раз в 30 сек. заодно держит статус "в сети"
    with Session(engine) as db:
        me_user = get_user(db, authorization)
        friend_requests = db.scalar(
            select(func.count())
            .select_from(Friendship)
            .where(Friendship.to_id == me_user.id, Friendship.accepted.is_(False))
        )
        return {"friend_requests": friend_requests or 0, "coins": me_user.coins}


# --- колоды ---


def deck_out(deck_id, name, lands, cards, tactic="", own=False):
    return {
        "id": deck_id,
        "name": name,
        "tactic": tactic,
        "lands": lands,
        "own": own,
        "cards": [{"card": rules.card_view(CARDS[card_id]), "copies": copies} for card_id, copies in cards],
    }


class DeckIn(BaseModel):
    name: str
    lands: list[str]
    cards: dict[str, int]


@app.get("/api/cards")
def all_cards(authorization: str = Header(default="")):
    # справочник для редактора колод
    with Session(engine) as db:
        get_user(db, authorization)
    return [rules.card_view(card) for card in CARDS.values()]


@app.get("/api/decks")
def decks(authorization: str = Header(default="")):
    # стартовые (состав открыт всем) + свои колоды игрока
    with Session(engine) as db:
        user = get_user(db, authorization)
        result = [
            deck_out(deck["id"], deck["name"], deck["lands"], deck["cards"], deck["tactic"])
            for deck in DECKS.values()
        ]
        rows = db.scalars(select(UserDeck).where(UserDeck.user_id == user.id).order_by(UserDeck.id))
        for row in rows:
            cards = list(json.loads(row.cards).items())
            result.append(deck_out(f"u{row.id}", row.name, json.loads(row.lands), cards, own=True))
        return result


def save_deck_row(row: UserDeck, data: DeckIn):
    name = data.name.strip()
    problem = deck_problem(name, data.lands, data.cards)
    if problem:
        raise HTTPException(422, problem)
    row.name = name
    row.lands = json.dumps(data.lands)
    row.cards = json.dumps(data.cards)


@app.post("/api/decks")
def create_deck(data: DeckIn, authorization: str = Header(default="")):
    with Session(engine) as db:
        user = get_user(db, authorization)
        count = db.scalar(select(func.count()).select_from(UserDeck).where(UserDeck.user_id == user.id))
        if count >= MAX_USER_DECKS:
            raise HTTPException(409, f"Своих колод можно не больше {MAX_USER_DECKS}")
        row = UserDeck(user_id=user.id)
        save_deck_row(row, data)
        db.add(row)
        db.commit()
        return {"id": f"u{row.id}"}


def own_deck(db: Session, user: User, deck_id: str) -> UserDeck:
    row = None
    if deck_id.startswith("u") and deck_id[1:].isdigit():
        row = db.get(UserDeck, int(deck_id[1:]))
    if not row or row.user_id != user.id:
        raise HTTPException(404, "Колода не найдена")
    return row


@app.put("/api/decks/{deck_id}")
def update_deck(deck_id: str, data: DeckIn, authorization: str = Header(default="")):
    with Session(engine) as db:
        user = get_user(db, authorization)
        row = own_deck(db, user, deck_id)
        save_deck_row(row, data)
        db.commit()
        return {"id": deck_id}


@app.delete("/api/decks/{deck_id}")
def delete_deck(deck_id: str, authorization: str = Header(default="")):
    with Session(engine) as db:
        user = get_user(db, authorization)
        db.delete(own_deck(db, user, deck_id))
        db.commit()
        return {"ok": True}


# --- магазин ---


class ItemIn(BaseModel):
    item: str


def owned_ids(db: Session, user_id: int) -> set[str]:
    return set(db.scalars(select(OwnedItem.item_id).where(OwnedItem.user_id == user_id)))


def is_equipped(user: User, item: dict) -> bool:
    if item["kind"] == "frame":
        return user.frame == item["value"]
    if item["kind"] == "back":
        return user.card_back == item["value"]
    return False  # эмоции работают все купленные сразу


@app.get("/api/shop")
def shop_list(authorization: str = Header(default="")):
    with Session(engine) as db:
        user = get_user(db, authorization)
        owned = owned_ids(db, user.id)
        items = [
            {**item, "owned": item["id"] in owned, "equipped": is_equipped(user, item)}
            for item in shop.ITEMS
        ]
        return {"coins": user.coins, "items": items, "rewards": shop.REWARDS}


@app.post("/api/shop/buy")
def shop_buy(data: ItemIn, authorization: str = Header(default="")):
    item = shop.ITEMS_BY_ID.get(data.item)
    if not item:
        raise HTTPException(404, "Такого товара нет")
    with Session(engine) as db:
        user = get_user(db, authorization)
        if item["id"] in owned_ids(db, user.id):
            raise HTTPException(409, "Уже куплено")
        if user.coins < item["price"]:
            raise HTTPException(402, "Не хватает монет")
        user.coins -= item["price"]
        db.add(OwnedItem(user_id=user.id, item_id=item["id"]))
        db.commit()
        # новая эмоция сразу доступна в матче
        if item["kind"] == "emote":
            online.user_emotes[user.id] = online.load_emotes(user.id)
        return {"coins": user.coins}


@app.post("/api/shop/equip")
def shop_equip(data: ItemIn, authorization: str = Header(default="")):
    # item = "frame-none" или "back-default" - снять
    with Session(engine) as db:
        user = get_user(db, authorization)
        if data.item == "frame-none":
            user.frame = "none"
        elif data.item == "back-default":
            user.card_back = "default"
        else:
            item = shop.ITEMS_BY_ID.get(data.item)
            if not item or item["id"] not in owned_ids(db, user.id):
                raise HTTPException(404, "Сначала купите")
            if item["kind"] == "frame":
                user.frame = item["value"]
            elif item["kind"] == "back":
                user.card_back = item["value"]
        db.commit()
        return {"frame": user.frame, "card_back": user.card_back}


# --- аватар ---

AVATAR_MAX_BYTES = 200_000
# первые байты файла: так узнаём настоящий формат, а не верим расширению
AVATAR_SIGNATURES = {b"\x89PNG": "image/png", b"\xff\xd8\xff": "image/jpeg", b"RIFF": "image/webp"}


class AvatarIn(BaseModel):
    image: str  # data:image/...;base64,...


@app.post("/api/avatar")
def upload_avatar(data: AvatarIn, authorization: str = Header(default="")):
    # браузер уже ужал картинку до 128x128
    try:
        raw = base64.b64decode(data.image.split(",", 1)[-1], validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(422, "Не похоже на картинку")
    if len(raw) > AVATAR_MAX_BYTES:
        raise HTTPException(413, "Картинка слишком большая")
    mime = next((kind for sign, kind in AVATAR_SIGNATURES.items() if raw.startswith(sign)), None)
    # RIFF бывает и у звука/видео, у webp дальше идёт слово WEBP
    if mime == "image/webp" and raw[8:12] != b"WEBP":
        mime = None
    if not mime:
        raise HTTPException(422, "Нужна картинка PNG, JPEG или WebP")
    with Session(engine) as db:
        user = get_user(db, authorization)
        user.avatar = raw
        user.avatar_type = mime
        user.avatar_version += 1
        db.commit()
        return {"avatar_version": user.avatar_version}


@app.post("/api/avatar/delete")
def delete_avatar(authorization: str = Header(default="")):
    with Session(engine) as db:
        user = get_user(db, authorization)
        user.avatar = None
        user.avatar_type = None
        user.avatar_version += 1
        db.commit()
        return {"avatar_version": user.avatar_version}


@app.get("/api/avatar/{username}")
def get_avatar(username: str):
    # без токена: <img> не умеет слать заголовки. аватары и так видны всем
    with Session(engine) as db:
        user = db.scalar(select(User).where(User.username == username))
        if not user or not user.avatar:
            raise HTTPException(404, "Нет аватара")
        # ?v=номер в адресе меняется при новой картинке, так что кэшировать можно надолго
        return Response(
            content=user.avatar,
            media_type=user.avatar_type,
            headers={"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"},
        )


# --- аналитика ---

# строка лога, где игрок сыграл карту: Имя выставляет "Карта" / Имя применяет директиву "Карта"
PLAY_LINE = re.compile(r'^(.+) (?:выставляет|применяет директиву) "(.+?)"')
STATS_CACHE = {"at": 0.0, "data": None}
STATS_MATCHES = 500  # смотрим последние матчи, не всю историю


def played_cards(match: Match, player_name: str) -> tuple[set[str], set[str]]:
    # какие карты сыграл игрок и какие соперник
    mine, theirs = set(), set()
    for line in json.loads(match.log):
        found = PLAY_LINE.match(line)
        if not found:
            continue
        if found.group(1) == player_name:
            mine.add(found.group(2))
        else:
            theirs.add(found.group(2))
    return mine, theirs


def add_result(table: dict, key: str, won: bool):
    row = table.setdefault(key, {"name": key, "games": 0, "wins": 0})
    row["games"] += 1
    row["wins"] += int(won)


def with_rate(table: dict) -> list:
    rows = list(table.values())
    for row in rows:
        row["winrate"] = round(row["wins"] / row["games"] * 100) if row["games"] else 0
    return sorted(rows, key=lambda row: -row["games"])


def global_stats(db: Session) -> dict:
    # общая картина по последним матчам. считаем раз в минуту
    if STATS_CACHE["data"] and time.monotonic() - STATS_CACHE["at"] < 60:
        return STATS_CACHE["data"]
    matches = db.scalars(select(Match).order_by(Match.created_at.desc()).limit(STATS_MATCHES)).all()
    decks, cards, modes = {}, {}, {}
    for match in matches:
        player = db.get(User, match.player_id)
        player_won = match.winner == "player"
        modes[match.mode] = modes.get(match.mode, 0) + 1
        add_result(decks, match.deck, player_won)
        add_result(decks, match.opponent_deck or "?", not player_won)
        mine, theirs = played_cards(match, player.username if player else "")
        for name in mine:
            add_result(cards, name, player_won)
        for name in theirs:
            add_result(cards, name, not player_won)
    data = {"matches": len(matches), "modes": modes, "decks": with_rate(decks), "cards": with_rate(cards)}
    STATS_CACHE.update(at=time.monotonic(), data=data)
    return data


@app.get("/api/stats")
def stats(authorization: str = Header(default="")):
    with Session(engine) as db:
        user = get_user(db, authorization)
        matches = db.scalars(
            select(Match)
            .where(or_(Match.player_id == user.id, Match.opponent_id == user.id))
            .order_by(Match.created_at.desc())
            .limit(200)
        ).all()
        by_mode, by_deck, cards = {}, {}, {}
        total_time = 0
        for match in matches:
            view = match_for(db, match, user.id)
            won = view["result"] == "win"
            add_result(by_mode, match.mode, won)
            add_result(by_deck, view["deck"], won)
            total_time += match.duration_sec
            mine, _ = played_cards(match, user.username)
            for name in mine:
                add_result(cards, name, won)
        favourite = with_rate(cards)[:5]
        return {
            "global": global_stats(db),
            "me": {
                "matches": len(matches),
                "avg_duration_sec": round(total_time / len(matches)) if matches else 0,
                "modes": with_rate(by_mode),
                "decks": with_rate(by_deck),
                "cards": favourite,
            },
        }


# --- история матчей ---


def match_for(db: Session, match: Match, user_id: int, with_log: bool = False) -> dict:
    # матч глазами игрока: для соперника всё зеркально
    if match.player_id == user_id:
        won = match.winner == "player"
        my_hp, opponent_hp = match.player_hp, match.opponent_hp
        opponent = match.opponent_name
        elo_change = match.elo_change
        deck = match.deck
    else:
        won = match.winner == "opponent"
        my_hp, opponent_hp = match.opponent_hp, match.player_hp
        # мы второй игрок, соперник - тот, кто в player_id
        opponent = db.get(User, match.player_id).username
        elo_change = -match.elo_change
        deck = match.opponent_deck
    result = {
        "id": match.id,
        "mode": match.mode,
        "result": "win" if won else "lose",
        "opponent": opponent,
        "date": as_utc(match.created_at).isoformat(),
        "turns": match.turns,
        "duration_sec": match.duration_sec,
        "my_hp": my_hp,
        "opponent_hp": opponent_hp,
        "elo_change": elo_change,
        "deck": deck,
    }
    if with_log:
        result["log"] = json.loads(match.log)
    return result


@app.get("/api/matches")
def my_matches(authorization: str = Header(default="")):
    with Session(engine) as db:
        me_user = get_user(db, authorization)
        matches = db.scalars(
            select(Match)
            .where(or_(Match.player_id == me_user.id, Match.opponent_id == me_user.id))
            .order_by(Match.created_at.desc())
            .limit(100)
        )
        return [match_for(db, match, me_user.id) for match in matches]


@app.get("/api/matches/{match_id}")
def match_details(match_id: int, authorization: str = Header(default="")):
    with Session(engine) as db:
        me_user = get_user(db, authorization)
        match = db.get(Match, match_id)
        # чужие матчи не показываем
        if not match or me_user.id not in (match.player_id, match.opponent_id):
            raise HTTPException(404, "Матч не найден")
        return match_for(db, match, me_user.id, with_log=True)
