# магазин: только косметика, карты не продаются. монеты дают только за матчи

ITEMS = [
    # рамки аватара
    {"id": "frame-copper", "kind": "frame", "value": "copper", "name": "Медная рамка", "price": 100},
    {"id": "frame-steel", "kind": "frame", "value": "steel", "name": "Стальная рамка", "price": 200},
    {"id": "frame-brass", "kind": "frame", "value": "brass", "name": "Латунная рамка", "price": 400},
    # рубашки карт (их видит соперник)
    {"id": "back-rivets", "kind": "back", "value": "rivets", "name": "Рубашка \"Заклёпки\"", "price": 150},
    {"id": "back-blueprint", "kind": "back", "value": "blueprint", "name": "Рубашка \"Чертёж\"", "price": 250},
    {"id": "back-furnace", "kind": "back", "value": "furnace", "name": "Рубашка \"Топка\"", "price": 400},
    # эмоции сверх базовых 4
    {"id": "emote-gg", "kind": "emote", "value": "Хорошая игра!", "name": "Эмоция \"Хорошая игра!\"", "price": 80},
    {"id": "emote-oops", "kind": "emote", "value": "Упс...", "name": "Эмоция \"Упс...\"", "price": 80},
    {"id": "emote-steam", "kind": "emote", "value": "Пар пошёл!", "name": "Эмоция \"Пар пошёл!\"", "price": 120},
    {"id": "emote-hello", "kind": "emote", "value": "Привет!", "name": "Эмоция \"Привет!\"", "price": 50},
]

ITEMS_BY_ID = {item["id"]: item for item in ITEMS}

BASE_EMOTES = ["Ха-ха!", "Грр...", "Эх...", "Хм..."]

# сколько монет за матч: (победа, поражение)
REWARDS = {"bot": (5, 0), "casual": (20, 5), "rank": (30, 10)}
# сдался на первых ходах - за поражение ничего, чтобы не фармили сдачей
MIN_TURNS_FOR_LOSS_REWARD = 4


def reward(mode, won, turns):
    win_coins, loss_coins = REWARDS[mode]
    if won:
        return win_coins
    if turns < MIN_TURNS_FOR_LOSS_REWARD:
        return 0
    return loss_coins
