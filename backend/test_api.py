# лаба 5: все основные запросы и операции с базой
from conftest import make_user, set_coins

GOOD_DECK = {
    "name": "Тестовая",
    "lands": ["coal", "coal", "steel", "steel"],
    "cards": {
        "stoker": 3, "mechanic": 3, "blueprint": 3, "smokestack": 3, "hammer": 3, "cart": 3, "stormer": 3,
        "sapper": 3, "boiler": 3, "barrage": 3, "furnace": 3, "welder": 3, "guard": 3, "plate": 1,
    },
}


def until(ws, kind, check=lambda message: True):
    # ждём нужное сообщение websocket, остальные пропускаем
    for _ in range(300):
        message = ws.receive_json()
        if message["type"] == kind and check(message):
            return message
    raise AssertionError(f"не пришло {kind}")


def test_register_login_me(client):
    response = client.post("/api/register", json={"username": "api_user", "email": "api@test.io", "password": "secret123"})
    assert response.status_code == 200
    # без подтверждения почты не пускает
    assert client.post("/api/login", json={"login": "api_user", "password": "secret123"}).status_code == 403
    headers = make_user(client, "api_user")
    me = client.get("/api/me", headers=headers).json()
    assert me["username"] == "api_user"
    assert me["email"] == "api@test.io"
    # тот же логин второй раз нельзя
    again = client.post("/api/register", json={"username": "api_user", "email": "other@test.io", "password": "secret123"})
    assert again.status_code == 409


def test_deck_crud(client):
    headers = make_user(client, "deck_owner")
    # Create
    created = client.post("/api/decks", json=GOOD_DECK, headers=headers)
    assert created.status_code == 200
    deck_id = created.json()["id"]
    # Read
    decks = client.get("/api/decks", headers=headers).json()
    mine = [deck for deck in decks if deck["id"] == deck_id][0]
    assert mine["name"] == "Тестовая" and mine["own"] is True
    assert sum(item["copies"] for item in mine["cards"]) == 40
    # Update
    changed = {**GOOD_DECK, "name": "Переименована"}
    assert client.put(f"/api/decks/{deck_id}", json=changed, headers=headers).status_code == 200
    names = [deck["name"] for deck in client.get("/api/decks", headers=headers).json()]
    assert "Переименована" in names
    # Delete
    assert client.delete(f"/api/decks/{deck_id}", headers=headers).status_code == 200
    ids = [deck["id"] for deck in client.get("/api/decks", headers=headers).json()]
    assert deck_id not in ids


def test_deck_rules_are_checked(client):
    headers = make_user(client, "deck_rules")
    small = {**GOOD_DECK, "cards": {"hammer": 3}}
    assert client.post("/api/decks", json=small, headers=headers).status_code == 422
    five_copies = {**GOOD_DECK, "cards": {**GOOD_DECK["cards"], "hammer": 5}}
    assert client.post("/api/decks", json=five_copies, headers=headers).status_code == 422


def test_friends_flow(client):
    first = make_user(client, "friend_a")
    second = make_user(client, "friend_b")
    assert client.post("/api/friends/request", json={"username": "friend_b"}, headers=first).json()["status"] == "outgoing"
    assert client.get("/api/notifications", headers=second).json()["friend_requests"] == 1
    assert client.get("/api/friends", headers=second).json()["incoming"] == ["friend_a"]
    client.post("/api/friends/accept", json={"username": "friend_a"}, headers=second)
    friends = client.get("/api/friends", headers=first).json()["friends"]
    assert [friend["username"] for friend in friends] == ["friend_b"]
    client.post("/api/friends/remove", json={"username": "friend_a"}, headers=second)
    assert client.get("/api/friends", headers=first).json()["friends"] == []


def test_shop_buy_and_equip(client):
    headers = make_user(client, "buyer")
    assert client.post("/api/shop/buy", json={"item": "frame-copper"}, headers=headers).status_code == 402
    set_coins("buyer", 300)
    assert client.post("/api/shop/buy", json={"item": "frame-copper"}, headers=headers).json()["coins"] == 200
    assert client.post("/api/shop/equip", json={"item": "frame-copper"}, headers=headers).json()["frame"] == "copper"
    profile = client.get("/api/users/buyer", headers=headers).json()
    assert profile["frame"] == "copper"


def test_bot_match_is_saved_to_history(client):
    headers = make_user(client, "bot_player")
    with client.websocket_connect("/api/ws") as ws:
        ws.send_json({"type": "auth", "token": headers["Authorization"][7:]})
        until(ws, "hello")
        ws.send_json({"type": "bot.start", "deck": "steam"})
        until(ws, "game.start")
        ws.send_json({"type": "game.action", "action": "surrender"})
        until(ws, "game", lambda m: m["view"]["phase"] == "finished")
    history = client.get("/api/matches", headers=headers).json()
    assert len(history) == 1 and history[0]["mode"] == "bot" and history[0]["result"] == "lose"
    details = client.get(f"/api/matches/{history[0]['id']}", headers=headers).json()
    assert details["log"][-1].endswith("сдаётся")
    # бой с ботом есть в истории, но в статистику не идёт
    assert client.get("/api/stats", headers=headers).json()["me"]["matches"] == 0


def test_ranked_match_changes_elo(client):
    first = make_user(client, "rank_a")
    second = make_user(client, "rank_b")
    with client.websocket_connect("/api/ws") as ws_a, client.websocket_connect("/api/ws") as ws_b:
        ws_a.send_json({"type": "auth", "token": first["Authorization"][7:]})
        ws_b.send_json({"type": "auth", "token": second["Authorization"][7:]})
        until(ws_a, "hello")
        until(ws_b, "hello")
        ws_a.send_json({"type": "queue.join", "mode": "rank", "deck": "steam"})
        ws_b.send_json({"type": "queue.join", "mode": "rank", "deck": "chem"})
        until(ws_a, "game.start")
        until(ws_b, "game.start")
        ws_b.send_json({"type": "game.action", "action": "surrender"})
        result = until(ws_a, "game", lambda m: m["view"]["phase"] == "finished")["view"]
    assert result["winner"] == "me" and result["eloChange"] == 16
    leaders = {row["username"]: row["elo"] for row in client.get("/api/leaderboard", headers=first).json()}
    assert leaders["rank_a"] == 1516 and leaders["rank_b"] == 1484
