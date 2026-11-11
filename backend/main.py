import hashlib
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone
from html import escape

import httpx
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import DateTime, String, create_engine, inspect, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

engine = create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)
JWT_SECRET = os.environ["JWT_SECRET"]
ph = PasswordHasher()

# почта: письма шлём через Resend, без ключа просто пишем письмо в лог (для разработки)
RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "")
MAIL_FROM = os.environ.get("MAIL_FROM", "Industry Dominion <noreply@card-game.white-blue.uk>")
SITE_URL = os.environ.get("SITE_URL", "http://localhost:5173")

VERIFY_LINK_LIFETIME = timedelta(hours=24)  # сколько живёт ссылка из письма
RESET_LINK_LIFETIME = timedelta(hours=1)  # ссылка на сброс пароля живёт меньше
RESEND_PAUSE = timedelta(seconds=60)  # не чаще одного письма в минуту на аккаунт

# логгер uvicorn, чтобы сообщения были видны в docker compose logs
log = logging.getLogger("uvicorn.error")


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc)
    )
    # подтверждение почты: в базе храним не саму ссылку, а её хеш
    email_verified: Mapped[bool] = mapped_column(default=False)
    verify_token_hash: Mapped[str | None] = mapped_column(String(64))
    verify_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # сброс пароля: такая же схема, отдельная ссылка
    reset_token_hash: Mapped[str | None] = mapped_column(String(64))
    reset_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # токены, выданные до этого момента, больше не действуют
    password_changed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


def add_missing_columns():
    # create_all не меняет уже созданную таблицу, поэтому новые столбцы добавляем сами
    existing = {column["name"] for column in inspect(engine).get_columns("users")}
    new_columns = {
        "email_verified": "BOOLEAN NOT NULL DEFAULT FALSE",
        "verify_token_hash": "VARCHAR(64)",
        "verify_sent_at": "TIMESTAMP WITH TIME ZONE",
        "reset_token_hash": "VARCHAR(64)",
        "reset_sent_at": "TIMESTAMP WITH TIME ZONE",
        "password_changed_at": "TIMESTAMP WITH TIME ZONE",
    }
    with engine.begin() as conn:
        for name, sql_type in new_columns.items():
            if name not in existing:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {name} {sql_type}"))


Base.metadata.create_all(engine)  # создаёт таблицы при старте
add_missing_columns()
if not RESEND_API_KEY:
    log.warning("RESEND_API_KEY не задан: письма не отправляются, ссылки будут в логе")

app = FastAPI()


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


def make_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "iat": int(now.timestamp()),  # когда выдан, нужно для сброса пароля
        "exp": now + timedelta(days=7),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def as_utc(moment: datetime) -> datetime:
    # SQLite возвращает время без пояса, Postgres с поясом. Приводим к одному виду
    if moment.tzinfo is None:
        return moment.replace(tzinfo=timezone.utc)
    return moment


def passed_since(moment: datetime | None, period: timedelta) -> bool:
    # прошло ли period с момента moment (нет даты - считаем, что прошло)
    if moment is None:
        return True
    return datetime.now(timezone.utc) - as_utc(moment) > period


def find_user(db: Session, login: str) -> User | None:
    return db.scalar(
        select(User).where(or_(User.username == login, User.email == login.lower()))
    )


def new_verify_link(user: User) -> str:
    # каждая новая ссылка заменяет старую, старая перестаёт работать
    token = secrets.token_urlsafe(32)
    user.verify_token_hash = hash_token(token)
    user.verify_sent_at = datetime.now(timezone.utc)
    return f"{SITE_URL}/verify?token={token}"


def send_email(email: str, subject: str, html: str, link: str):
    if not RESEND_API_KEY:
        log.warning("Письмо для %s не отправлено (нет ключа). Ссылка: %s", email, link)
        return

    # письмо уходит в фоне, после ответа игроку, поэтому ошибку можем только записать в лог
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
    # если кто-то занял логин или почту и не подтвердил за сутки, освобождаем их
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

    # токен для входа не выдаём: сначала надо подтвердить почту
    background.add_task(send_verify_email, email, data.username, link)
    return {"email": email}


@app.post("/api/login")
def login(data: LoginIn):
    with Session(engine) as db:
        user = find_user(db, data.login)
        try:
            if not user:
                raise VerifyMismatchError
            ph.verify(user.password_hash, data.password)
        except VerifyMismatchError:
            raise HTTPException(401, "Неверный логин или пароль")
        # про почту говорим только после верного пароля, чтобы не подсказывать чужим
        if not user.email_verified:
            raise HTTPException(403, "Почта не подтверждена. Проверьте письмо")
        return {"token": make_token(user), "username": user.username}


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
        user.verify_token_hash = None  # одна ссылка - один раз
        db.commit()
        # почта подтверждена, сразу пускаем на сайт
        return {"token": make_token(user), "username": user.username}


@app.post("/api/resend-verification")
def resend_verification(data: ResendIn, background: BackgroundTasks):
    with Session(engine) as db:
        user = find_user(db, data.login)
        # нет такого аккаунта или он уже подтверждён - молча ничего не делаем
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
        # отвечаем одинаково, есть аккаунт или нет, чтобы по ответу нельзя было
        # проверять чужие почты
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
    with Session(engine) as db:
        user = db.scalar(
            select(User).where(User.reset_token_hash == hash_token(data.token))
        )
        if not user:
            raise HTTPException(400, "Ссылка неверная или уже использована")
        if passed_since(user.reset_sent_at, RESET_LINK_LIFETIME):
            raise HTTPException(400, "Ссылка устарела. Запросите сброс ещё раз")

        user.password_hash = ph.hash(data.password)
        user.reset_token_hash = None  # одна ссылка - один раз
        # время с точностью до секунды, как iat в токене
        user.password_changed_at = datetime.now(timezone.utc).replace(microsecond=0)
        # письмо дошло до этой почты, значит она точно настоящая
        user.email_verified = True
        user.verify_token_hash = None
        db.commit()
        return {"token": make_token(user), "username": user.username}


@app.get("/api/me")
def me(authorization: str = Header(default="")):
    try:
        payload = jwt.decode(
            authorization.removeprefix("Bearer "), JWT_SECRET, algorithms=["HS256"]
        )
    except jwt.PyJWTError:
        raise HTTPException(401, "Нужна авторизация")
    with Session(engine) as db:
        user = db.get(User, int(payload["sub"]))
        if not user:
            raise HTTPException(401, "Нужна авторизация")
        # пароль сменили после выдачи токена - старый вход больше не действует
        issued_at = payload.get("iat", 0)
        if user.password_changed_at and issued_at < as_utc(user.password_changed_at).timestamp():
            raise HTTPException(401, "Пароль был изменён, войдите заново")
        # сайт спрашивает /api/me при каждом открытии, тут же выдаём новый токен на 7 дней.
        # Так тот, кто заходит хотя бы раз в неделю, никогда не вылетает
        return {"username": user.username, "email": user.email, "token": make_token(user)}
