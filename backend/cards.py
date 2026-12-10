# справочник карт и стартовые колоды. все карты свои, из оригинала только идея двух колод

# эффекты (kind):
#   damage_hq       урон штабу соперника
#   draw            взять карты
#   repair_hq       ремонт своего штаба
#   repair_all      снять урон со всех своих юнитов
#   boost_lane      свой юнит в зоне: +атака до конца хода
#   damage_opposite урон юниту соперника в зоне
#   weaken_opposite юнит соперника в зоне: -атака навсегда
#   bounce_opposite юнит соперника в зоне уходит в руку владельца
#   disable_land    заглушить участок соперника в зоне
#   sacrifice_own   уничтожить своего юнита в зоне (цена)
#   boost_all       все свои юниты: +атака до конца хода
# "в зоне" = зона карты на поле, у директивы - зона, куда её бросили
#
# static у построек (действует, пока стоит):
#   guard  свой юнит в зоне: +защита
#   block  юнит соперника в зоне не атакует

# эффекты, которым нужна зона
LANE_EFFECTS = {
    "boost_lane",
    "damage_opposite",
    "weaken_opposite",
    "bounce_opposite",
    "disable_land",
    "sacrifice_own",
}


def unit(card_id, name, cost, land, attack, defense, text, on_play=None, on_flip=None):
    return {
        "id": card_id,
        "name": name,
        "type": "unit",
        "cost": cost,
        "landType": land,
        "attack": attack,
        "defense": defense,
        "text": text,
        "onPlay": on_play or [],
        "onFlip": on_flip or [],
    }


def building(card_id, name, cost, land, text, on_flip=None, static=None):
    return {
        "id": card_id,
        "name": name,
        "type": "building",
        "cost": cost,
        "landType": land,
        "text": text,
        "onPlay": [],
        "onFlip": on_flip or [],
        "static": static,
    }


def spell(card_id, name, cost, land, text, on_play):
    return {
        "id": card_id,
        "name": name,
        "type": "spell",
        "cost": cost,
        "landType": land,
        "text": text,
        "onPlay": on_play,
        "onFlip": [],
    }


def effect(kind, amount=0):
    return {"kind": kind, "amount": amount}


CARD_LIST = [
    # --- общие ---
    unit("stoker", "Кочегар", 0, "any", 1, 1, "Простой рабочий. Выходит бесплатно."),
    unit("mechanic", "Механик", 1, "any", 2, 2, "Форсаж: взять 1 карту.", on_flip=[effect("draw", 1)]),
    spell("blueprint", "Свежий чертёж", 0, "any", "Взять 1 карту.", [effect("draw", 1)]),
    building(
        "smokestack", "Дымовая труба", 1, "any",
        "Форсаж: 1 урон штабу соперника.", on_flip=[effect("damage_hq", 1)],
    ),
    unit(
        "foreman", "Бригадир", 1, "any", 1, 3,
        "Форсаж: 1 урон юниту напротив.", on_flip=[effect("damage_opposite", 1)],
    ),
    building(
        "toolbox", "Ящик с инструментом", 0, "any",
        "Юнит в этой зоне получает +1 к защите.", static={"kind": "guard", "amount": 1},
    ),
    # --- уголь: натиск и жертвы ---
    unit("hammer", "Паровой молот", 1, "coal", 3, 2, "Бьёт сильно, но долго не живёт."),
    unit(
        "cart", "Угольная вагонетка", 1, "coal", 2, 2,
        "При выходе: 1 урон штабу соперника.", on_play=[effect("damage_hq", 1)],
    ),
    unit("stormer", "Угольный штурмовик", 2, "coal", 4, 2, "Пыль, жар и никакой пощады."),
    unit(
        "sapper", "Подрывник", 1, "coal", 2, 1,
        "Форсаж: уничтожить этого юнита и нанести 3 урона юниту напротив.",
        on_flip=[effect("sacrifice_own"), effect("damage_opposite", 3)],
    ),
    building(
        "boiler", "Котельная", 1, "coal",
        "Форсаж: юнит в этой зоне получает +2 к атаке до конца хода.",
        on_flip=[effect("boost_lane", 2)],
    ),
    spell("barrage", "Артобстрел", 2, "coal", "3 урона штабу соперника.", [effect("damage_hq", 3)]),
    spell(
        "furnace", "Топка", 1, "coal",
        "Бросьте в зону со своим юнитом: он уничтожается, штаб соперника получает 4 урона.",
        [effect("sacrifice_own"), effect("damage_hq", 4)],
    ),
    # --- сталь: держать удар ---
    unit("welder", "Сварщик", 1, "steel", 2, 3, "Держит удар и чинит что попало."),
    unit("guard", "Клёпаный страж", 2, "steel", 2, 5, "Стена из заклёпок и упрямства."),
    building(
        "plate", "Бронеплита", 1, "steel",
        "Юнит в этой зоне получает +2 к защите.", static={"kind": "guard", "amount": 2},
    ),
    building(
        "workshop", "Ремонтный цех", 1, "steel",
        "Форсаж: снять 1 урон со всех своих юнитов.", on_flip=[effect("repair_all", 1)],
    ),
    unit(
        "riveter", "Клепальщик", 1, "steel", 1, 3,
        "Форсаж: снять 1 урон со всех своих юнитов.", on_flip=[effect("repair_all", 1)],
    ),
    unit("bastion", "Стальной бастион", 2, "steel", 3, 3, "Медленный, но пробить его непросто."),
    building(
        "forge", "Кузня", 1, "steel",
        "Форсаж: штаб восстанавливает 1.", on_flip=[effect("repair_hq", 1)],
    ),
    spell("emergency", "Аварийная бригада", 1, "steel", "Штаб восстанавливает 3.", [effect("repair_hq", 3)]),
    # --- химия: ослабить и заглушить ---
    unit(
        "poisoner", "Химик-отравитель", 1, "chem", 2, 2,
        "Форсаж: 1 урон штабу соперника.", on_flip=[effect("damage_hq", 1)],
    ),
    unit(
        "sprayer", "Распылитель", 1, "chem", 1, 3,
        "Форсаж: юнит напротив навсегда теряет 1 атаки.", on_flip=[effect("weaken_opposite", 1)],
    ),
    unit("acidgolem", "Кислотный голем", 2, "chem", 3, 3, "Шипит, дымит и разъедает броню."),
    spell(
        "fog", "Ядовитый туман", 1, "chem",
        "Бросьте в зону: 2 урона юниту соперника в ней.", [effect("damage_opposite", 2)],
    ),
    spell(
        "sabotage", "Диверсия", 2, "chem",
        "Бросьте в зону: участок соперника в ней заглушён до конца игры.",
        [effect("disable_land")],
    ),
    building(
        "gascurtain", "Газовая завеса", 1, "chem",
        "Юнит соперника в этой зоне не может атаковать.", static={"kind": "block", "amount": 0},
    ),
    spell(
        "acidrain", "Кислотный дождь", 2, "chem",
        "Бросьте в зону: юнит соперника в ней теряет 1 атаки навсегда и получает 3 урона.",
        [effect("weaken_opposite", 1), effect("damage_opposite", 3)],
    ),
    building(
        "lab", "Подпольная лаборатория", 1, "chem",
        "Форсаж: юнит соперника напротив навсегда теряет 1 атаки.",
        on_flip=[effect("weaken_opposite", 1)],
    ),
    # --- нефть: темп и добор ---
    unit(
        "courier", "Мотокурьер", 1, "oil", 2, 2,
        "При выходе: взять 1 карту.", on_play=[effect("draw", 1)],
    ),
    unit("tanker", "Цистерна", 1, "oil", 1, 4, "Толстые стенки, полный бак."),
    unit("armortrain", "Бронепоезд", 2, "oil", 3, 3, "Остановить его сложнее, чем разогнать."),
    spell(
        "tugboat", "Буксир", 1, "oil",
        "Бросьте в зону: юнит соперника в ней возвращается в руку владельца.",
        [effect("bounce_opposite")],
    ),
    building(
        "derrick", "Нефтевышка", 1, "oil",
        "Форсаж: взять 1 карту.", on_flip=[effect("draw", 1)],
    ),
    unit("dragster", "Нефтяной болид", 1, "oil", 3, 1, "Быстрый и хрупкий."),
    building(
        "refinery", "Нефтезавод", 2, "oil",
        "Форсаж: взять 2 карты.", on_flip=[effect("draw", 2)],
    ),
    spell(
        "fueltank", "Полный бак", 1, "oil",
        "Бросьте в зону со своим юнитом: он получает +3 к атаке до конца хода. Взять 1 карту.",
        [effect("boost_lane", 3), effect("draw", 1)],
    ),
    # --- энергия: добор, дешёвые директивы, усиления на ход ---
    unit(
        "lineman", "Монтёр", 1, "power", 1, 3,
        "При выходе: взять 1 карту.", on_play=[effect("draw", 1)],
    ),
    unit(
        "tesla", "Катушка Теслы", 2, "power", 3, 3,
        "Форсаж: 2 урона юниту напротив.", on_flip=[effect("damage_opposite", 2)],
    ),
    unit(
        "dynamo", "Динамо-машина", 2, "power", 2, 4,
        "Форсаж: взять 2 карты.", on_flip=[effect("draw", 2)],
    ),
    building(
        "generator", "Генератор", 1, "power",
        "Форсаж: юнит в этой зоне получает +1 к атаке до конца хода. Взять 1 карту.",
        on_flip=[effect("boost_lane", 1), effect("draw", 1)],
    ),
    spell(
        "spark", "Искра", 1, "power",
        "Бросьте в зону: 2 урона юниту соперника в ней. Взять 1 карту.",
        [effect("damage_opposite", 2), effect("draw", 1)],
    ),
    spell(
        "surge", "Скачок напряжения", 1, "power",
        "Все свои юниты получают +1 к атаке до конца хода.", [effect("boost_all", 1)],
    ),
    spell("shortcircuit", "Короткое замыкание", 1, "power", "Взять 2 карты.", [effect("draw", 2)]),
]

CARDS = {card["id"]: card for card in CARD_LIST}

# общая часть обеих колод: 9 карт
COMMON = [("stoker", 3), ("mechanic", 2), ("blueprint", 2), ("smokestack", 2)]

DECKS = {
    # быстрый урон: дешёвые юниты, жертвы ради урона по штабу.
    # добивающих мало (2 Артобстрела, 2 Топки) - соперник может их посчитать
    "steam": {
        "id": "steam",
        "name": "Паровой натиск",
        "tactic": "Давить с первых ходов и добивать штаб жертвами. Добивающих карт всего четыре.",
        "lands": ["coal", "coal", "steel", "steel"],
        "cards": COMMON
        + [
            ("hammer", 3), ("cart", 3), ("stormer", 3), ("sapper", 3), ("boiler", 3),
            ("barrage", 2), ("furnace", 2),
            ("welder", 3), ("guard", 3), ("plate", 3), ("workshop", 3),
        ],
    },
    # долгая игра: глушить участки, ослаблять и отбрасывать юнитов, добирать карты.
    # 3 Диверсии решают, какие карты соперник сможет играть, завес всего 2
    "chem": {
        "id": "chem",
        "name": "Химический контроль",
        "tactic": "Ломать планы соперника: глушить участки, ослаблять юнитов, тянуть игру и добирать карты.",
        "lands": ["chem", "chem", "oil", "oil"],
        "cards": COMMON
        + [
            ("poisoner", 3), ("sprayer", 3), ("acidgolem", 3), ("fog", 3),
            ("sabotage", 3), ("gascurtain", 2),
            ("courier", 3), ("tanker", 3), ("armortrain", 3), ("tugboat", 2), ("derrick", 3),
        ],
    },
}


def deck_size(deck_id: str) -> int:
    return sum(copies for _, copies in DECKS[deck_id]["cards"])


# --- своя колода (правила §3) ---

LAND_TYPES = ["coal", "steel", "oil", "power", "chem"]
MIN_DECK = 40
MAX_COPIES = 4
MAX_USER_DECKS = 5


def deck_problem(name, lands, cards):
    # None = колода по правилам, иначе что не так
    if not name or len(name) > 32:
        return "Название от 1 до 32 символов"
    if len(lands) != 4 or any(land not in LAND_TYPES for land in lands):
        return "Нужно выбрать 4 участка"
    total = 0
    for card_id, copies in cards.items():
        if card_id not in CARDS:
            return "В колоде неизвестная карта"
        if not isinstance(copies, int) or copies < 1 or copies > MAX_COPIES:
            return f"Каждой карты от 1 до {MAX_COPIES} копий"
        total += copies
    if total < MIN_DECK:
        return f"В колоде должно быть не меньше {MIN_DECK} карт, сейчас {total}"
    return None
