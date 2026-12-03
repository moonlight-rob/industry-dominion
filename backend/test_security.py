# лаба 6: безопасные проверки защиты. всё на временной тестовой базе
import base64

import jwt

import main
from conftest import make_user
from test_api import GOOD_DECK


def test_sql_injection_in_login_does_not_work(client):
    make_user(client, "victim")
    for payload in ["' OR '1'='1", "victim' --", "\" OR 1=1; DROP TABLE users; --"]:
        response = client.post("/api/login", json={"login": payload, "password": payload})
        assert response.status_code == 401
    # таблица на месте, жертва входит как обычно
    assert client.post("/api/login", json={"login": "victim", "password": "secret123"}).status_code == 200


def test_sql_injection_in_url_is_just_a_name(client):
    headers = make_user(client, "sqli_viewer")
    response = client.get("/api/users/x' OR '1'='1", headers=headers)
    assert response.status_code == 404


def test_xss_in_username_is_rejected(client):
    response = client.post(
        "/api/register",
        json={"username": "<script>alert(1)</script>", "email": "xss@test.io", "password": "secret123"},
    )
    assert response.status_code == 422


def test_svg_with_script_is_not_accepted_as_avatar(client):
    headers = make_user(client, "avatar_user")
    svg = base64.b64encode(b"<svg onload=alert(1)></svg>").decode()
    response = client.post("/api/avatar", json={"image": f"data:image/svg+xml;base64,{svg}"}, headers=headers)
    assert response.status_code == 422


def test_requests_without_token_are_refused(client):
    # CSRF: токен не в cookie, чужой сайт не может приложить его к запросу
    for path in ["/api/me", "/api/friends", "/api/decks", "/api/matches", "/api/shop"]:
        assert client.get(path).status_code == 401
    assert client.post("/api/decks", json=GOOD_DECK).status_code == 401


def test_no_cors_for_other_sites(client):
    # браузер спросит разрешение (preflight) - сервер не разрешает чужой origin
    response = client.options(
        "/api/decks",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in response.headers


def test_forged_and_expired_tokens(client):
    forged = jwt.encode({"sub": "1", "iat": 0, "exp": 9999999999}, "wrong-secret", algorithm="HS256")
    assert client.get("/api/me", headers={"Authorization": f"Bearer {forged}"}).status_code == 401
    expired = jwt.encode({"sub": "1", "iat": 0, "exp": 1}, main.JWT_SECRET, algorithm="HS256")
    assert client.get("/api/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401
    # алгоритм "none" (подпись не нужна) не принимается
    unsigned = jwt.encode({"sub": "1"}, None, algorithm="none")
    assert client.get("/api/me", headers={"Authorization": f"Bearer {unsigned}"}).status_code == 401


def test_brute_force_is_blocked(client):
    make_user(client, "brute_target")
    codes = [
        client.post("/api/login", json={"login": "brute_target", "password": f"guess{i}"}).status_code
        for i in range(6)
    ]
    assert codes == [401, 401, 401, 401, 401, 429]
    # даже верный пароль не пройдёт, пока идёт пауза
    right = client.post("/api/login", json={"login": "brute_target", "password": "secret123"})
    assert right.status_code == 429


def test_weak_password_is_rejected(client):
    response = client.post(
        "/api/register", json={"username": "weakling", "email": "weak@test.io", "password": "onlyletters"}
    )
    assert response.status_code == 422


def test_cannot_touch_someone_elses_deck(client):
    owner = make_user(client, "deck_owner2")
    thief = make_user(client, "deck_thief")
    deck_id = client.post("/api/decks", json=GOOD_DECK, headers=owner).json()["id"]
    assert client.put(f"/api/decks/{deck_id}", json=GOOD_DECK, headers=thief).status_code == 404
    assert client.delete(f"/api/decks/{deck_id}", headers=thief).status_code == 404
    assert deck_id not in [deck["id"] for deck in client.get("/api/decks", headers=thief).json()]


def test_cannot_read_someone_elses_match(client):
    player = make_user(client, "match_owner")
    stranger = make_user(client, "match_stranger")
    with client.websocket_connect("/api/ws") as ws:
        ws.send_json({"type": "auth", "token": player["Authorization"][7:]})
        ws.send_json({"type": "bot.start", "deck": "steam"})
        ws.send_json({"type": "game.action", "action": "surrender"})
        for _ in range(100):
            message = ws.receive_json()
            if message["type"] == "game" and message["view"]["phase"] == "finished":
                break
    match_id = client.get("/api/matches", headers=player).json()[0]["id"]
    assert client.get(f"/api/matches/{match_id}", headers=stranger).status_code == 404


def test_old_token_dies_after_password_reset(client):
    headers = make_user(client, "reset_user")
    # как будто открыли ссылку из письма
    token = "reset-token-for-test"
    from sqlalchemy.orm import Session
    from sqlalchemy import update
    from datetime import datetime, timezone

    with Session(main.engine) as db:
        db.execute(
            update(main.User)
            .where(main.User.username == "reset_user")
            .values(reset_token_hash=main.hash_token(token), reset_sent_at=datetime.now(timezone.utc))
        )
        db.commit()
    assert client.post("/api/reset-password", json={"token": token, "password": "newpass123"}).status_code == 200
    assert client.get("/api/me", headers=headers).status_code == 401


def test_websocket_without_valid_token_is_closed(client):
    with client.websocket_connect("/api/ws") as ws:
        ws.send_json({"type": "auth", "token": "not-a-token"})
        assert ws.receive_json()["message"] == "Нужна авторизация"


def test_opponent_hand_is_hidden_and_turn_is_enforced(client):
    first = make_user(client, "hidden_a")
    second = make_user(client, "hidden_b")
    with client.websocket_connect("/api/ws") as ws_a, client.websocket_connect("/api/ws") as ws_b:
        ws_a.send_json({"type": "auth", "token": first["Authorization"][7:]})
        ws_b.send_json({"type": "auth", "token": second["Authorization"][7:]})
        ws_a.send_json({"type": "queue.join", "mode": "casual", "deck": "steam"})
        ws_b.send_json({"type": "queue.join", "mode": "casual", "deck": "chem"})
        view = None
        for _ in range(300):
            message = ws_a.receive_json()
            if message["type"] == "game" and message["view"]["phase"] == "main":
                view = message["view"]
                break
        # карты соперника не приходят вообще, только количество
        assert view["players"]["opponent"]["hand"] == []
        assert view["players"]["opponent"]["handCount"] >= 5
        # ходить в чужой ход нельзя
        waiting = ws_a if view["active"] == "opponent" else ws_b
        waiting.send_json({"type": "game.action", "action": "draw"})
        for _ in range(50):
            message = waiting.receive_json()
            if message["type"] == "game.error":
                assert message["message"] == "Сейчас не ваш ход"
                break
        ws_a.send_json({"type": "game.action", "action": "surrender"})


def test_websocket_flood_is_cut(client):
    headers = make_user(client, "flooder")
    with client.websocket_connect("/api/ws") as ws:
        ws.send_json({"type": "auth", "token": headers["Authorization"][7:]})
        for _ in range(30):
            ws.send_json({"type": "ping"})
        messages = []
        for _ in range(10):
            message = ws.receive_json()
            messages.append(message)
            if message.get("type") == "error":
                break
        assert messages[-1] == {"type": "error", "message": "Слишком много сообщений"}
