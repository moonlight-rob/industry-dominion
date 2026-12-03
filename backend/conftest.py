# общая настройка тестов. запуск: cd backend && pip install -r requirements-dev.txt && python -m pytest
import os
import tempfile

import pytest

# тесты идут на отдельной временной sqlite, рабочую базу не трогаем
os.environ.setdefault("DATABASE_URL", "sqlite:///" + os.path.join(tempfile.mkdtemp(), "test.db"))
os.environ.setdefault("JWT_SECRET", "test-secret-only-for-tests-0123456789")

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import update  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

import main  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def clean_login_counters():
    # счётчики неудачных входов в памяти, между тестами обнуляем
    main.failed_logins.clear()


def make_user(client, name, password="secret123"):
    # регистрация + подтверждение почты прямо в базе (письма в тестах не ходят)
    client.post("/api/register", json={"username": name, "email": f"{name}@test.io", "password": password})
    with Session(main.engine) as db:
        db.execute(update(main.User).where(main.User.username == name).values(email_verified=True))
        db.commit()
    token = client.post("/api/login", json={"login": name, "password": password}).json()["token"]
    return {"Authorization": f"Bearer {token}"}


def set_coins(name, coins):
    with Session(main.engine) as db:
        db.execute(update(main.User).where(main.User.username == name).values(coins=coins))
        db.commit()
