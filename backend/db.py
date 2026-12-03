import os
from datetime import datetime, timedelta, timezone

import jwt
from sqlalchemy import DateTime, ForeignKey, LargeBinary, String, Text, UniqueConstraint, create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

# база, таблицы и проверка токена. нужно и main.py, и online.py

engine = create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)
JWT_SECRET = os.environ["JWT_SECRET"]
START_ELO = 1500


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
    # в базе только хеш токена
    email_verified: Mapped[bool] = mapped_column(default=False)
    verify_token_hash: Mapped[str | None] = mapped_column(String(64))
    verify_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # то же для сброса
    reset_token_hash: Mapped[str | None] = mapped_column(String(64))
    reset_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # jwt старше - недействительны
    password_changed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    token_version: Mapped[int] = mapped_column(default=0)
    elo: Mapped[int] = mapped_column(default=START_ELO)
    # для статуса "в сети"
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # смена почты: новая ждёт подтверждения по ссылке
    pending_email: Mapped[str | None] = mapped_column(String(255))
    email_change_token_hash: Mapped[str | None] = mapped_column(String(64))
    email_change_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # монеты за матчи и надетая косметика
    coins: Mapped[int] = mapped_column(default=0)
    frame: Mapped[str] = mapped_column(String(32), default="none")
    card_back: Mapped[str] = mapped_column(String(32), default="default")
    # аватар 128x128, сама картинка в базе (маленькая)
    avatar: Mapped[bytes | None] = mapped_column(LargeBinary)
    avatar_type: Mapped[str | None] = mapped_column(String(32))
    avatar_version: Mapped[int] = mapped_column(default=0)


class UserDeck(Base):
    # своя колода. cards - json {"card_id": копий}, lands - json список из 4 участков
    __tablename__ = "decks"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(32))
    lands: Mapped[str] = mapped_column(Text)
    cards: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class OwnedItem(Base):
    # купленная косметика
    __tablename__ = "owned_items"
    __table_args__ = (UniqueConstraint("user_id", "item_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    item_id: Mapped[str] = mapped_column(String(32))


class Friendship(Base):
    # одна строка на пару. accepted = false - заявка от from_id к to_id
    __tablename__ = "friendships"
    id: Mapped[int] = mapped_column(primary_key=True)
    from_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    to_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    accepted: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class Match(Base):
    # один матч = одна строка. winner: "player" или "opponent"
    __tablename__ = "matches"
    id: Mapped[int] = mapped_column(primary_key=True)
    mode: Mapped[str] = mapped_column(String(16))  # bot / casual / rank
    player_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    # с ботом opponent_id пустой, есть только имя
    opponent_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    opponent_name: Mapped[str] = mapped_column(String(32))
    winner: Mapped[str] = mapped_column(String(16))
    player_hp: Mapped[int]
    opponent_hp: Mapped[int]
    turns: Mapped[int]
    duration_sec: Mapped[int]
    elo_change: Mapped[int] = mapped_column(default=0)  # для игрока, у соперника с минусом
    deck: Mapped[str] = mapped_column(String(64))  # колода игрока
    opponent_deck: Mapped[str] = mapped_column(String(64), default="")
    log: Mapped[str] = mapped_column(Text)  # json-список строк
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


def add_missing_columns():
    # миграций нет, create_all старую таблицу не трогает - докидываем столбцы руками
    existing = {column["name"] for column in inspect(engine).get_columns("users")}
    new_columns = {
        "email_verified": "BOOLEAN NOT NULL DEFAULT FALSE",
        "verify_token_hash": "VARCHAR(64)",
        "verify_sent_at": "TIMESTAMP WITH TIME ZONE",
        "reset_token_hash": "VARCHAR(64)",
        "reset_sent_at": "TIMESTAMP WITH TIME ZONE",
        "password_changed_at": "TIMESTAMP WITH TIME ZONE",
        "elo": f"INTEGER NOT NULL DEFAULT {START_ELO}",
        "last_seen_at": "TIMESTAMP WITH TIME ZONE",
        "pending_email": "VARCHAR(255)",
        "email_change_token_hash": "VARCHAR(64)",
        "email_change_sent_at": "TIMESTAMP WITH TIME ZONE",
        "coins": "INTEGER NOT NULL DEFAULT 0",
        "token_version": "INTEGER NOT NULL DEFAULT 0",
        "frame": "VARCHAR(32) NOT NULL DEFAULT 'none'",
        "card_back": "VARCHAR(32) NOT NULL DEFAULT 'default'",
        "avatar": "BYTEA",
        "avatar_type": "VARCHAR(32)",
        "avatar_version": "INTEGER NOT NULL DEFAULT 0",
    }
    with engine.begin() as conn:
        for name, sql_type in new_columns.items():
            if name not in existing:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {name} {sql_type}"))


Base.metadata.create_all(engine)  # таблицы при старте
add_missing_columns()


def as_utc(moment: datetime) -> datetime:
    # sqlite без tz, postgres с tz
    if moment.tzinfo is None:
        return moment.replace(tzinfo=timezone.utc)
    return moment


def passed_since(moment: datetime | None, period: timedelta) -> bool:
    # нет даты = прошло
    if moment is None:
        return True
    return datetime.now(timezone.utc) - as_utc(moment) > period


def user_from_token(db: Session, token: str) -> User | None:
    # плохой/протухший токен = None
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    user = db.get(User, int(payload["sub"]))
    if not user:
        return None
    # пароль меняли после iat - токен мёртвый
    issued_at = payload.get("iat", 0)
    if user.password_changed_at and issued_at < as_utc(user.password_changed_at).timestamp():
        return None
    # старые токены без "ver" считаем версией 0
    if payload.get("ver", 0) != user.token_version:
        return None
    return user
