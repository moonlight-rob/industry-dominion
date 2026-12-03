import asyncio
import json
import logging
import random
import time
from contextlib import asynccontextmanager

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

import game as rules
import shop
from cards import DECKS
from db import Friendship, Match, OwnedItem, User, UserDeck, engine, user_from_token

# --- игра по сети: одно websocket-соединение на вкладку ---
# всё состояние в памяти процесса (uvicorn с 1 воркером). рестарт сервера = матчи пропадают

router = APIRouter()
log = logging.getLogger("uvicorn.error")

TURN_CHOICES = (30, 60, 90, 120)
RANK_TURN_SECONDS = 60
COIN_SECONDS = 2.5  # анимация монеты
BOT_STEP_SECONDS = 0.9  # бот делает 1 действие раз в 0.9 сек
AUTO_END_SECONDS = 1.5  # делать нечего - ход кончится сам
RECONNECT_SECONDS = 60  # ждём отвалившегося игрока
MAX_MESSAGES_PER_SECOND = 20  # больше - это уже флуд, рвём соединение
EMOTE_PAUSE = 2  # не чаще раза в 2 сек
BOT_NAME = "Бот-Котельщик"

sockets: dict[int, set[WebSocket]] = {}  # user_id -> открытые вкладки
names: dict[int, str] = {}
user_emotes: dict[int, list[str]] = {}  # базовые + купленные
queue: dict[int, dict] = {}  # кто ищет соперника
lobbies: dict[str, dict] = {}  # код -> лобби
user_lobby: dict[int, str] = {}
rooms: dict[str, "Room"] = {}  # идущие матчи
user_room: dict[int, str] = {}


# --- отправка ---


async def send_socket(ws: WebSocket, message: dict):
    try:
        await ws.send_text(json.dumps(message, ensure_ascii=False))
    except Exception:
        pass  # вкладку закрыли - не страшно


async def send_user(user_id: int, message: dict):
    for ws in list(sockets.get(user_id, ())):
        await send_socket(ws, message)


async def send_all(message: dict):
    for user_id in list(sockets):
        await send_user(user_id, message)


async def send_error(ws: WebSocket, text: str):
    await send_socket(ws, {"type": "error", "message": text})


# --- комната матча ---


class Room:
    def __init__(self, mode, players, user_ids, turn_seconds, spectators):
        self.id = f"g{random.randint(100000, 999999)}"
        self.mode = mode  # bot / casual / rank
        self.user_ids = user_ids  # [id, id] или [id, None] с ботом
        self.turn_seconds = turn_seconds
        self.spectators = spectators
        self.watchers: set[WebSocket] = set()
        self.game = rules.create_game(*players)
        now = time.monotonic()
        self.started_at = now
        self.coin_until = now + COIN_SECONDS
        self.deadline = 0.0  # когда кончится ход
        self.last_turn = 0
        self.next_bot_at = 0.0
        self.auto_end_at = None
        self.paused_side = None  # кто отвалился
        self.pause_deadline = 0.0
        self.paused_at = 0.0
        self.last_emote = {}
        self.saved = False
        self.elo_changes = {0: 0, 1: 0}
        self.coins = {0: 0, 1: 0}  # заработано за матч
        self.finished_at = None

    def side_of(self, user_id):
        return self.user_ids.index(user_id)

    def is_bot(self, side):
        return self.user_ids[side] is None

    def view(self, side, spectator=False):
        view = rules.game_view(self.game, side, spectator)
        now = time.monotonic()
        if self.paused_side is not None:
            seconds_left = self.deadline - self.paused_at
        else:
            seconds_left = self.deadline - now
        if self.game["phase"] != "main":
            seconds_left = self.turn_seconds
        view["secondsLeft"] = max(0, round(seconds_left))
        view["turnSeconds"] = self.turn_seconds
        view["mode"] = self.mode
        view["gameId"] = self.id
        view["eloChange"] = None if spectator else self.elo_changes[side]
        view["coinsEarned"] = None if spectator else self.coins[side]
        view["paused"] = None
        if self.paused_side is not None:
            who = "opponent" if spectator or self.paused_side != side else "me"
            view["paused"] = {"who": who, "secondsLeft": max(0, round(self.pause_deadline - now))}
        return view

    def live_info(self):
        players = self.game["players"]
        return {
            "id": self.id,
            "players": [players[0]["name"], players[1]["name"]],
            "mode": self.mode,
            "turn": self.game["turnNumber"],
        }


async def push_room(room: Room):
    # всем участникам и зрителям - свежее состояние
    for side in (0, 1):
        user_id = room.user_ids[side]
        if user_id is not None:
            await send_user(user_id, {"type": "game", "view": room.view(side)})
    for ws in list(room.watchers):
        await send_socket(ws, {"type": "game", "view": room.view(0, spectator=True)})


def track_turn(room: Room):
    # новый ход = новый таймер
    now = time.monotonic()
    if room.game["turnNumber"] != room.last_turn:
        room.last_turn = room.game["turnNumber"]
        room.deadline = now + room.turn_seconds
        room.auto_end_at = None
        room.next_bot_at = now + BOT_STEP_SECONDS + 0.3


async def after_change(room: Room):
    track_turn(room)
    if room.game["phase"] == "finished" and not room.saved:
        finish_room(room)
        await send_all({"type": "live", "games": live_games()})
    await push_room(room)


def live_games():
    # матчи людей, где можно смотреть
    return [
        room.live_info()
        for room in rooms.values()
        if room.mode != "bot" and room.spectators and room.game["phase"] != "finished"
    ]


def card_back_of(user_id):
    if user_id is None:
        return "default"
    with Session(engine) as db:
        return db.get(User, user_id).card_back


def start_room(mode, entries, turn_seconds=60, spectators=True):
    # entries: [(user_id, name, колода), ...], у бота user_id = None
    players = [
        rules.make_player(name, deck, user_id, card_back_of(user_id)) for user_id, name, deck in entries
    ]
    user_ids = [user_id for user_id, _, _ in entries]
    room = Room(mode, players, user_ids, turn_seconds, spectators)
    rooms[room.id] = room
    for user_id in user_ids:
        if user_id is not None:
            user_room[user_id] = room.id
            queue.pop(user_id, None)
    return room


async def announce_start(room: Room):
    for side in (0, 1):
        user_id = room.user_ids[side]
        if user_id is not None:
            await send_user(user_id, {"type": "game.start", "gameId": room.id})
    await push_room(room)
    await send_all({"type": "live", "games": live_games()})


# --- конец матча: история и ELO ---


def finish_room(room: Room):
    room.saved = True
    room.finished_at = time.monotonic()
    for user_id in room.user_ids:
        if user_id is not None and user_room.get(user_id) == room.id:
            user_room.pop(user_id)
    try:
        save_match(room)
    except Exception:
        log.exception("Не получилось сохранить матч %s", room.id)


def save_match(room: Room):
    game = room.game
    players = game["players"]
    winner = game["winner"]
    with Session(engine) as db:
        if room.mode == "rank":
            first = db.get(User, room.user_ids[0])
            second = db.get(User, room.user_ids[1])
            winner_user, loser_user = (first, second) if winner == 0 else (second, first)
            delta = rules.elo_delta(winner_user.elo, loser_user.elo)
            winner_user.elo += delta
            loser_user.elo -= delta
            room.elo_changes = {winner: delta, rules.other(winner): -delta}
        # монеты за матч, боту не начисляем
        for side in (0, 1):
            user_id = room.user_ids[side]
            if user_id is None:
                continue
            coins = shop.reward(room.mode, side == winner, game["turnNumber"])
            db.get(User, user_id).coins += coins
            room.coins[side] = coins
        db.add(
            Match(
                mode=room.mode,
                player_id=room.user_ids[0],
                opponent_id=room.user_ids[1],
                opponent_name=players[1]["name"],
                winner="player" if winner == 0 else "opponent",
                player_hp=max(0, players[0]["hp"]),
                opponent_hp=max(0, players[1]["hp"]),
                turns=game["turnNumber"],
                duration_sec=round(time.monotonic() - room.started_at),
                elo_change=room.elo_changes[0],
                deck=players[0]["deckName"],
                opponent_deck=players[1]["deckName"],
                log=json.dumps(game["log"], ensure_ascii=False),
            )
        )
        db.commit()


# --- таймеры: один цикл на весь сервер ---


async def tick_room(room: Room):
    game = room.game
    now = time.monotonic()
    changed = False

    if game["phase"] == "coin" and now >= room.coin_until:
        rules.start_game(game)
        changed = True
    elif game["phase"] == "main":
        active = game["active"]
        if room.paused_side is not None:
            if now >= room.pause_deadline:
                rules.add_log(game, f"{game['players'][room.paused_side]['name']} не вернулся: техническое поражение")
                rules.surrender(game, room.paused_side)
                room.paused_side = None
                changed = True
        elif room.is_bot(active):
            if now >= room.next_bot_at:
                if not rules.bot_step(game, active):
                    rules.finish_turn(game, active)
                room.next_bot_at = now + BOT_STEP_SECONDS
                changed = True
        elif now >= room.deadline:
            rules.add_log(game, "Время хода вышло")
            rules.finish_turn(game, active)
            changed = True
        elif not rules.has_moves_left(game, active):
            if room.auto_end_at is None:
                room.auto_end_at = now + AUTO_END_SECONDS
            elif now >= room.auto_end_at:
                rules.finish_turn(game, active)
                changed = True

    if changed:
        await after_change(room)

    # законченный матч держим минуту, чтобы зрители увидели итог
    if room.finished_at and now - room.finished_at > 60:
        rooms.pop(room.id, None)


async def match_queue():
    # пары по ELO: окно растёт на 50 каждые 10 сек ожидания
    now = time.monotonic()
    for mode in ("casual", "rank"):
        waiting = sorted((e for e in queue.values() if e["mode"] == mode), key=lambda e: e["since"])
        used = set()
        for i, first in enumerate(waiting):
            if first["user_id"] in used:
                continue
            for second in waiting[i + 1:]:
                if second["user_id"] in used:
                    continue
                waited = now - min(first["since"], second["since"])
                window = 100 + 50 * int(waited // 10)
                if mode == "casual":
                    window += 200
                if abs(first["elo"] - second["elo"]) <= window:
                    used.update({first["user_id"], second["user_id"]})
                    turn = RANK_TURN_SECONDS if mode == "rank" else 60
                    room = start_room(
                        mode,
                        [
                            (first["user_id"], names[first["user_id"]], first["deck"]),
                            (second["user_id"], names[second["user_id"]], second["deck"]),
                        ],
                        turn_seconds=turn,
                    )
                    await announce_start(room)
                    break


async def ticker():
    counter = 0
    while True:
        await asyncio.sleep(0.25)
        try:
            for room in list(rooms.values()):
                await tick_room(room)
            counter += 1
            if counter % 4 == 0:
                await match_queue()
        except Exception:
            log.exception("Ошибка в цикле игр")


@asynccontextmanager
async def run_ticker(app):
    # цикл таймеров живёт, пока работает сервер (lifespan у FastAPI)
    task = asyncio.get_running_loop().create_task(ticker())
    yield
    task.cancel()


# --- лобби ---


def lobby_view(lobby):
    return {
        "code": lobby["code"],
        "name": lobby["name"],
        "host": names[lobby["host"]],
        "guest": names.get(lobby["guest"]) if lobby["guest"] else None,
        "guestReady": lobby["guestReady"],
        "private": lobby["private"],
        "spectators": lobby["spectators"],
        "turnSeconds": lobby["turnSeconds"],
    }


def public_lobbies():
    result = []
    for lobby in lobbies.values():
        if lobby["private"]:
            continue
        info = lobby_view(lobby)
        info["players"] = 2 if lobby["guest"] else 1
        result.append(info)
    return result


async def push_lobby(lobby):
    for user_id in (lobby["host"], lobby["guest"]):
        if user_id:
            await send_user(user_id, {"type": "lobby", "lobby": lobby_view(lobby)})


async def close_lobby(code, message):
    lobby = lobbies.pop(code, None)
    if not lobby:
        return
    for user_id in (lobby["host"], lobby["guest"]):
        if user_id:
            user_lobby.pop(user_id, None)
            await send_user(user_id, {"type": "lobby", "lobby": None, "message": message})
    await send_all({"type": "lobbies", "list": public_lobbies()})


async def leave_lobby(user_id):
    code = user_lobby.get(user_id)
    if not code or code not in lobbies:
        return
    lobby = lobbies[code]
    if lobby["host"] == user_id:
        await close_lobby(code, "Хозяин закрыл лобби")
        return
    # гость ушёл - место свободно
    lobby["guest"] = None
    lobby["guestReady"] = False
    user_lobby.pop(user_id, None)
    await send_user(user_id, {"type": "lobby", "lobby": None})
    await push_lobby(lobby)
    await send_all({"type": "lobbies", "list": public_lobbies()})


def new_code():
    while True:
        code = str(random.randint(10000, 99999))
        if code not in lobbies:
            return code


def is_busy(user_id):
    return user_id in user_room or user_id in user_lobby or user_id in queue


def are_friends(first_id, second_id):
    with Session(engine) as db:
        row = db.scalar(
            select(Friendship).where(
                Friendship.accepted,
                or_(
                    and_(Friendship.from_id == first_id, Friendship.to_id == second_id),
                    and_(Friendship.from_id == second_id, Friendship.to_id == first_id),
                ),
            )
        )
        return row is not None


def find_online(username):
    for user_id, name in names.items():
        if name == username and sockets.get(user_id):
            return user_id
    return None


def pick_deck(user_id, value):
    # стартовая ("steam", "chem") или своя ("u12"). чужую или битую - заменяем на стартовую
    value = str(value or "")
    if value in DECKS:
        return DECKS[value]
    if value.startswith("u") and value[1:].isdigit():
        with Session(engine) as db:
            row = db.get(UserDeck, int(value[1:]))
            if row and row.user_id == user_id:
                return {
                    "id": value,
                    "name": row.name,
                    "lands": json.loads(row.lands),
                    "cards": list(json.loads(row.cards).items()),
                }
    return DECKS["steam"]


def create_lobby(user_id, data, private_default=False):
    turn = data.get("turnSeconds")
    if turn not in TURN_CHOICES:
        turn = 60
    name = str(data.get("name") or f"Лобби {names[user_id]}")[:32].strip() or f"Лобби {names[user_id]}"
    code = new_code()
    lobbies[code] = {
        "code": code,
        "name": name,
        "host": user_id,
        "hostDeck": pick_deck(user_id, data.get("deck")),
        "guest": None,
        "guestDeck": DECKS["steam"],
        "guestReady": False,
        "private": bool(data.get("private", private_default)),
        "spectators": bool(data.get("spectators", True)),
        "turnSeconds": turn,
    }
    user_lobby[user_id] = code
    return lobbies[code]


async def invite(user_id, lobby, username, ws):
    target = find_online(username)
    if target is None:
        await send_error(ws, f"{username} сейчас не в сети")
        return
    if not are_friends(user_id, target):
        await send_error(ws, "Позвать можно только друга")
        return
    await send_user(
        target,
        {"type": "invite", "from": names[user_id], "code": lobby["code"], "lobbyName": lobby["name"]},
    )
    await send_socket(ws, {"type": "notice", "message": f"Приглашение для {username} отправлено"})


# --- разбор сообщений ---


async def handle(user_id: int, ws: WebSocket, message: dict):
    kind = message.get("type")

    if kind == "ping":
        return

    # --- поиск соперника ---
    if kind == "queue.join":
        mode = message.get("mode")
        if mode not in ("casual", "rank"):
            return
        if is_busy(user_id):
            await send_error(ws, "Сначала закончите текущий матч или выйдите из лобби")
            return
        with Session(engine) as db:
            elo = db.get(User, user_id).elo
        queue[user_id] = {
            "user_id": user_id,
            "mode": mode,
            "elo": elo,
            "deck": pick_deck(user_id, message.get("deck")),
            "since": time.monotonic(),
        }
        await send_user(user_id, {"type": "queue", "status": "searching", "mode": mode})
        return

    if kind == "queue.leave":
        queue.pop(user_id, None)
        await send_user(user_id, {"type": "queue", "status": "idle"})
        return

    if kind == "bot.start":
        if user_id in user_room:
            await send_error(ws, "У вас уже идёт матч")
            return
        queue.pop(user_id, None)
        await leave_lobby(user_id)
        deck = pick_deck(user_id, message.get("deck"))
        # бот берёт стартовую колоду, не такую, как у игрока
        bot_deck = DECKS["chem"] if deck["id"] == "steam" else DECKS["steam"]
        room = start_room("bot", [(user_id, names[user_id], deck), (None, BOT_NAME, bot_deck)], spectators=False)
        await send_user(user_id, {"type": "queue", "status": "idle"})
        await announce_start(room)
        return

    # --- лобби ---
    if kind == "lobby.create":
        if is_busy(user_id):
            await send_error(ws, "Сначала закончите текущий матч или выйдите из поиска")
            return
        lobby = create_lobby(user_id, message)
        await push_lobby(lobby)
        await send_all({"type": "lobbies", "list": public_lobbies()})
        return

    if kind == "lobby.join":
        code = str(message.get("code", "")).strip()
        lobby = lobbies.get(code)
        if not lobby:
            await send_error(ws, "Лобби с таким кодом нет")
            return
        if user_lobby.get(user_id) == code:
            await push_lobby(lobby)
            return
        if is_busy(user_id):
            await send_error(ws, "Сначала закончите текущий матч или выйдите из поиска")
            return
        if lobby["guest"]:
            await send_error(ws, "Лобби уже заполнено")
            return
        lobby["guest"] = user_id
        lobby["guestDeck"] = pick_deck(user_id, message.get("deck"))
        lobby["guestReady"] = False
        user_lobby[user_id] = code
        await push_lobby(lobby)
        await send_all({"type": "lobbies", "list": public_lobbies()})
        return

    if kind == "lobby.leave":
        await leave_lobby(user_id)
        return

    if kind == "lobby.ready":
        lobby = lobbies.get(user_lobby.get(user_id, ""))
        if lobby and lobby["guest"] == user_id:
            lobby["guestReady"] = bool(message.get("ready"))
            await push_lobby(lobby)
        return

    if kind == "lobby.start":
        lobby = lobbies.get(user_lobby.get(user_id, ""))
        if not lobby or lobby["host"] != user_id:
            return
        if not lobby["guest"] or not lobby["guestReady"]:
            await send_error(ws, "Соперник ещё не готов")
            return
        code = lobby["code"]
        lobbies.pop(code)
        user_lobby.pop(lobby["host"], None)
        user_lobby.pop(lobby["guest"], None)
        room = start_room(
            "casual",
            [
                (lobby["host"], names[lobby["host"]], lobby["hostDeck"]),
                (lobby["guest"], names[lobby["guest"]], lobby["guestDeck"]),
            ],
            turn_seconds=lobby["turnSeconds"],
            spectators=lobby["spectators"],
        )
        await send_all({"type": "lobbies", "list": public_lobbies()})
        await announce_start(room)
        return

    if kind == "lobby.invite":
        lobby = lobbies.get(user_lobby.get(user_id, ""))
        if not lobby or lobby["host"] != user_id:
            await send_error(ws, "Звать в бой может хозяин лобби")
            return
        await invite(user_id, lobby, str(message.get("username", "")), ws)
        return

    if kind == "invite.quick":
        # "Позвать в бой" из друзей: своё закрытое лобби + приглашение
        if user_id in user_room or user_id in queue:
            await send_error(ws, "Сначала закончите текущий матч или выйдите из поиска")
            return
        lobby = lobbies.get(user_lobby.get(user_id, ""))
        if lobby is None:
            username = str(message.get("username", ""))
            lobby = create_lobby(
                user_id, {"name": f"{names[user_id]} против {username}", "private": True, "deck": message.get("deck")}
            )
            await push_lobby(lobby)
        await invite(user_id, lobby, str(message.get("username", "")), ws)
        return

    if kind == "invite.decline":
        lobby = lobbies.get(str(message.get("code", "")))
        if lobby:
            await send_user(lobby["host"], {"type": "notice", "message": f"{names[user_id]} отказался от приглашения"})
        return

    # --- матч ---
    if kind == "game.action":
        room = rooms.get(user_room.get(user_id, ""))
        if not room:
            await send_error(ws, "Матч уже закончился")
            return
        side = room.side_of(user_id)
        game = room.game
        action = message.get("action")
        error = None
        if action == "play":
            error = rules.play_card(game, side, message.get("instanceId"), message.get("lane"))
        elif action == "draw":
            error = rules.draw_for_action(game, side)
        elif action == "flip":
            lane = message.get("lane")
            slot = message.get("slot")
            if lane not in range(rules.LANES) or slot not in ("unit", "building"):
                error = "Неверный ход"
            else:
                error = rules.flip_card(game, side, lane, slot)
        elif action == "endTurn":
            error = rules.finish_turn(game, side)
        elif action == "surrender":
            rules.surrender(game, side)
        else:
            error = "Неверный ход"
        if error:
            await send_socket(ws, {"type": "game.error", "message": error})
        await after_change(room)
        return

    if kind == "game.emote":
        room = rooms.get(user_room.get(user_id, ""))
        text = message.get("text")
        if not room or text not in user_emotes.get(user_id, shop.BASE_EMOTES):
            return
        now = time.monotonic()
        if now - room.last_emote.get(user_id, 0) < EMOTE_PAUSE:
            return
        room.last_emote[user_id] = now
        await send_emote(room, room.side_of(user_id), text)
        # бот отвечает в половине случаев
        if room.mode == "bot" and random.random() < 0.5:
            asyncio.get_running_loop().create_task(bot_emote(room))
        return

    if kind == "watch":
        room = rooms.get(str(message.get("gameId", "")))
        if not room or not room.spectators or room.mode == "bot":
            await send_error(ws, "Этот матч смотреть нельзя")
            return
        room.watchers.add(ws)
        await send_socket(ws, {"type": "game", "view": room.view(0, spectator=True)})
        return

    if kind == "unwatch":
        for room in rooms.values():
            room.watchers.discard(ws)
        return


async def send_emote(room: Room, side: int, text: str):
    for viewer in (0, 1):
        user_id = room.user_ids[viewer]
        if user_id is not None:
            who = "me" if viewer == side else "opponent"
            await send_user(user_id, {"type": "emote", "side": who, "text": text})
    for ws in list(room.watchers):
        await send_socket(ws, {"type": "emote", "side": "me" if side == 0 else "opponent", "text": text})


async def bot_emote(room: Room):
    await asyncio.sleep(2.2)
    await send_emote(room, 1, random.choice(shop.BASE_EMOTES))


# --- подключение ---


async def hello(user_id: int, ws: WebSocket):
    lobby = lobbies.get(user_lobby.get(user_id, ""))
    entry = queue.get(user_id)
    await send_socket(
        ws,
        {
            "type": "hello",
            "online": len(sockets),
            "lobbies": public_lobbies(),
            "live": live_games(),
            "lobby": lobby_view(lobby) if lobby else None,
            "queue": {"status": "searching", "mode": entry["mode"]} if entry else {"status": "idle"},
            "gameId": user_room.get(user_id),
            "emotes": user_emotes.get(user_id, shop.BASE_EMOTES),
        },
    )
    room = rooms.get(user_room.get(user_id, ""))
    if room:
        await send_socket(ws, {"type": "game", "view": room.view(room.side_of(user_id))})


def load_emotes(user_id):
    with Session(engine) as db:
        owned = db.scalars(select(OwnedItem.item_id).where(OwnedItem.user_id == user_id))
        extra = [shop.ITEMS_BY_ID[item]["value"] for item in owned if shop.ITEMS_BY_ID.get(item, {}).get("kind") == "emote"]
    return shop.BASE_EMOTES + extra


async def on_connect(user_id: int, name: str, ws: WebSocket):
    first_tab = not sockets.get(user_id)
    sockets.setdefault(user_id, set()).add(ws)
    names[user_id] = name
    user_emotes[user_id] = load_emotes(user_id)
    room = rooms.get(user_room.get(user_id, ""))
    if room and room.paused_side == room.side_of(user_id):
        # вернулся - продолжаем, таймер хода сдвигаем на время паузы
        room.deadline += time.monotonic() - room.paused_at
        room.paused_side = None
        rules.add_log(room.game, f"{name} вернулся в матч")
        await push_room(room)
    await hello(user_id, ws)
    if first_tab:
        await send_all({"type": "online", "count": len(sockets)})


async def on_disconnect(user_id: int, ws: WebSocket):
    tabs = sockets.get(user_id, set())
    tabs.discard(ws)
    for room in rooms.values():
        room.watchers.discard(ws)
    if tabs:
        return  # другая вкладка ещё открыта
    sockets.pop(user_id, None)
    queue.pop(user_id, None)
    await leave_lobby(user_id)
    room = rooms.get(user_room.get(user_id, ""))
    if room and room.game["phase"] != "finished" and room.paused_side is None:
        # ждём минуту, потом техническое поражение
        room.paused_side = room.side_of(user_id)
        room.paused_at = time.monotonic()
        room.pause_deadline = room.paused_at + RECONNECT_SECONDS
        rules.add_log(room.game, f"{names[user_id]} отключился, ждём {RECONNECT_SECONDS} сек")
        await push_room(room)
    await send_all({"type": "online", "count": len(sockets)})


@router.websocket("/api/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    # первым сообщением ждём токен (в адресе его не передаём, чтобы не попал в логи)
    try:
        first = json.loads(await asyncio.wait_for(ws.receive_text(), timeout=10))
    except Exception:
        await ws.close()
        return
    with Session(engine) as db:
        user = user_from_token(db, str(first.get("token", ""))) if first.get("type") == "auth" else None
        if not user or not user.email_verified:
            await send_error(ws, "Нужна авторизация")
            await ws.close()
            return
        user_id, name = user.id, user.username

    await on_connect(user_id, name, ws)
    window_start = time.monotonic()
    count = 0
    try:
        while True:
            text = await ws.receive_text()
            # защита от флуда: считаем сообщения за последнюю секунду
            now = time.monotonic()
            if now - window_start >= 1:
                window_start, count = now, 0
            count += 1
            if count > MAX_MESSAGES_PER_SECOND:
                await send_error(ws, "Слишком много сообщений")
                await ws.close()
                break
            try:
                message = json.loads(text)
            except json.JSONDecodeError:
                continue
            if isinstance(message, dict):
                await handle(user_id, ws, message)
    except WebSocketDisconnect:
        pass
    finally:
        await on_disconnect(user_id, ws)
