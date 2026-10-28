import os
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import String, create_engine, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

engine = create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)
JWT_SECRET = os.environ["JWT_SECRET"]
ph = PasswordHasher()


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


Base.metadata.create_all(engine)  # создаёт таблицы при старте
app = FastAPI()


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=32)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    login: str  # логин или email
    password: str


def make_token(user: User) -> str:
    payload = {
        "sub": str(user.id),
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


@app.post("/api/register")
def register(data: RegisterIn):
    user = User(
        username=data.username,
        email=data.email.lower(),
        password_hash=ph.hash(data.password),
    )
    with Session(engine) as db:
        db.add(user)
        try:
            db.commit()
        except IntegrityError:
            raise HTTPException(409, "Логин или email уже заняты")
        db.refresh(user)
        return {"token": make_token(user), "username": user.username}


@app.post("/api/login")
def login(data: LoginIn):
    with Session(engine) as db:
        user = db.scalar(
            select(User).where(
                or_(User.username == data.login, User.email == data.login.lower())
            )
        )
        try:
            if not user:
                raise VerifyMismatchError
            ph.verify(user.password_hash, data.password)
        except VerifyMismatchError:
            raise HTTPException(401, "Неверный логин или пароль")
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
        return {"username": user.username, "email": user.email}
