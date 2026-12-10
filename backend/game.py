import itertools
import random

from cards import CARDS, LANE_EFFECTS

# --- правила игры. только данные и функции, без сети ---
# состояние = обычные dict/list, ключи как у фронта (camelCase), чтобы отдавать без переделки
# стороны: 0 и 1 (индекс в game["players"])

MAX_HP = 25
ACTIONS_PER_TURN = 2
START_HAND = 5
LANES = 4

_ids = itertools.count(1)


def card(instance):
    return CARDS[instance["cardId"]]


def other(side):
    return 1 - side


def make_instance(card_id):
    return {
        "instanceId": f"c{next(_ids)}",
        "cardId": card_id,
        "state": "ready",  # ready / flipped / attacked
        "damage": 0,
        "tempAttack": 0,  # до конца хода
        "attackMod": 0,  # навсегда (ослабление)
    }


def make_player(name, deck, user_id=None, card_back="default"):
    # deck: {"id", "name", "lands", "cards": [(card_id, копий), ...]} - стартовая или своя
    cards = [make_instance(card_id) for card_id, copies in deck["cards"] for _ in range(copies)]
    random.shuffle(cards)
    return {
        "name": name,
        "userId": user_id,  # у бота None
        "deckId": deck["id"],
        "deckName": deck["name"],
        "cardBack": card_back,  # рубашка из магазина, видна сопернику
        "hp": MAX_HP,
        "actions": 0,
        "hand": cards[:START_HAND],
        "deck": cards[START_HAND:],
        "discard": [],
        "lands": [{"landType": land, "disabled": False} for land in deck["lands"]],
        "lanes": [{"unit": None, "building": None} for _ in deck["lands"]],
    }


def create_game(first_player, second_player):
    # игрок = make_player(...). монету бросаем сразу, показывает её клиент
    first = random.choice([0, 1])
    return {
        "players": [first_player, second_player],
        "active": first,
        "firstPlayer": first,
        "turnNumber": 0,
        "phase": "coin",  # coin / main / finished
        "winner": None,
        "totalWin": False,  # оба штаба в ноль сразу
        "log": [],
    }


def add_log(game, text):
    game["log"].append(text)


# --- подсчёты ---


def unit_at(game, side, lane):
    return game["players"][side]["lanes"][lane]["unit"]


def building_at(game, side, lane):
    return game["players"][side]["lanes"][lane]["building"]


def static_of(game, side, lane):
    # постоянный эффект постройки в зоне или None
    building = building_at(game, side, lane)
    if building is None:
        return None
    return card(building).get("static")


def attack_of(instance):
    # атака = база + бонус хода + ослабление, не меньше 0
    return max(0, card(instance).get("attack", 0) + instance["tempAttack"] + instance["attackMod"])


def defense_of(game, side, lane):
    # защита = база + бронеплита в той же зоне
    unit = unit_at(game, side, lane)
    defense = card(unit).get("defense", 0)
    static = static_of(game, side, lane)
    if static and static["kind"] == "guard":
        defense += static["amount"]
    return defense


def health_left(game, side, lane):
    return defense_of(game, side, lane) - unit_at(game, side, lane)["damage"]


def is_blocked(game, side, lane):
    # газовая завеса соперника напротив = не атакует
    static = static_of(game, other(side), lane)
    return static is not None and static["kind"] == "block"


def is_first_turn_limited(game):
    # ход 1: ни атаки, ни форсажа
    return game["turnNumber"] == 1


def needs_lane(template):
    # директиве нужна зона, если хоть один эффект про зону
    return any(effect["kind"] in LANE_EFFECTS for effect in template["onPlay"])


# --- цели эффектов ---


def target_ok(game, side, effect, lane):
    kind = effect["kind"]
    if kind not in LANE_EFFECTS:
        return True
    if lane is None:
        return False
    if kind in ("damage_opposite", "weaken_opposite", "bounce_opposite"):
        return unit_at(game, other(side), lane) is not None
    if kind == "disable_land":
        return not game["players"][other(side)]["lands"][lane]["disabled"]
    # sacrifice_own, boost_lane
    return unit_at(game, side, lane) is not None


def effects_ok(game, side, effects, lane):
    # нет цели = применять нельзя (правила 7.2)
    return all(target_ok(game, side, effect, lane) for effect in effects)


# --- розыгрыш ---


def resource_problem(game, side, instance):
    # хватает ли действий и участков. None = хватает
    template = card(instance)
    player = game["players"][side]
    if game["phase"] != "main" or game["active"] != side:
        return "Сейчас не ваш ход"
    if template["cost"] == 0:
        return None
    if player["actions"] < template["cost"]:
        return f"Нужно действий: {template['cost']}"
    working = [land for land in player["lands"] if not land["disabled"]]
    if template["landType"] != "any":
        working = [land for land in working if land["landType"] == template["landType"]]
    if len(working) < template["cost"]:
        return f"Нужно участков нужного типа: {template['cost']}, есть {len(working)}"
    return None


def can_place_in_lane(game, side, instance, lane):
    # занято своей картой - заменить можно, только если она ready
    slot = "unit" if card(instance)["type"] == "unit" else "building"
    occupant = game["players"][side]["lanes"][lane][slot]
    return occupant is None or occupant["state"] == "ready"


def valid_lanes(game, side, instance):
    # куда можно бросить карту. директиве без зоны - пустой список
    template = card(instance)
    if template["type"] == "spell":
        if not needs_lane(template):
            return []
        return [lane for lane in range(LANES) if effects_ok(game, side, template["onPlay"], lane)]
    return [lane for lane in range(LANES) if can_place_in_lane(game, side, instance, lane)]


def why_cannot_play(game, side, instance):
    problem = resource_problem(game, side, instance)
    if problem:
        return problem
    template = card(instance)
    if template["type"] == "spell" and not needs_lane(template):
        return None
    if not valid_lanes(game, side, instance):
        return "Нет подходящей цели" if template["type"] == "spell" else "Некуда выложить"
    return None


def to_discard(player, instance):
    # в сброс без урона и бонусов
    instance.update(state="ready", damage=0, tempAttack=0, attackMod=0)
    player["discard"].append(instance)


def kill_unit(game, side, lane):
    unit = unit_at(game, side, lane)
    game["players"][side]["lanes"][lane]["unit"] = None
    to_discard(game["players"][side], unit)
    add_log(game, f"{card(unit)['name']} уничтожен")


def draw_cards(player, amount):
    for _ in range(amount):
        # пустая колода - не проигрыш
        if player["deck"]:
            player["hand"].append(player["deck"].pop(0))


def apply_effect(game, side, effect, lane):
    player = game["players"][side]
    enemy = game["players"][other(side)]
    kind = effect["kind"]
    amount = effect["amount"]
    if not target_ok(game, side, effect, lane):
        return  # цель пропала - эффект просто не срабатывает

    if kind == "damage_hq":
        enemy["hp"] -= amount
        add_log(game, f"Штаб {enemy['name']} получает {amount} урона")
    elif kind == "draw":
        draw_cards(player, amount)
        add_log(game, f"{player['name']} берёт карт: {amount}")
    elif kind == "repair_hq":
        player["hp"] = min(MAX_HP, player["hp"] + amount)
        add_log(game, f"Штаб {player['name']} восстановлен на {amount}")
    elif kind == "repair_all":
        for slot in player["lanes"]:
            if slot["unit"]:
                slot["unit"]["damage"] = max(0, slot["unit"]["damage"] - amount)
        add_log(game, f"{player['name']} чинит своих юнитов")
    elif kind == "boost_lane":
        unit = unit_at(game, side, lane)
        unit["tempAttack"] += amount
        add_log(game, f"{card(unit)['name']} получает +{amount} к атаке до конца хода")
    elif kind == "boost_all":
        for slot in player["lanes"]:
            if slot["unit"]:
                slot["unit"]["tempAttack"] += amount
        add_log(game, f"Все юниты {player['name']} получают +{amount} к атаке до конца хода")
    elif kind == "damage_opposite":
        target = unit_at(game, other(side), lane)
        target["damage"] += amount
        add_log(game, f"{card(target)['name']} получает {amount} урона")
        if health_left(game, other(side), lane) <= 0:
            kill_unit(game, other(side), lane)
    elif kind == "weaken_opposite":
        target = unit_at(game, other(side), lane)
        target["attackMod"] -= amount
        add_log(game, f"{card(target)['name']} теряет {amount} атаки навсегда")
    elif kind == "bounce_opposite":
        target = unit_at(game, other(side), lane)
        enemy["lanes"][lane]["unit"] = None
        target.update(state="ready", damage=0, tempAttack=0, attackMod=0)
        enemy["hand"].append(target)
        add_log(game, f"{card(target)['name']} возвращается в руку {enemy['name']}")
    elif kind == "disable_land":
        enemy["lands"][lane]["disabled"] = True
        add_log(game, f"Участок {enemy['name']} в зоне {lane + 1} заглушён")
    elif kind == "sacrifice_own":
        kill_unit(game, side, lane)

    check_winner(game)


def play_card(game, side, instance_id, lane):
    # None = получилось, иначе текст ошибки
    player = game["players"][side]
    instance = next((c for c in player["hand"] if c["instanceId"] == instance_id), None)
    if instance is None:
        return "Карты нет в руке"
    problem = why_cannot_play(game, side, instance)
    if problem:
        return problem
    template = card(instance)
    if template["type"] != "spell" or needs_lane(template):
        if lane not in valid_lanes(game, side, instance):
            return "Сюда нельзя"

    player["hand"].remove(instance)
    player["actions"] = max(0, player["actions"] - template["cost"])

    if template["type"] == "spell":
        add_log(game, f"{player['name']} применяет директиву \"{template['name']}\"")
        to_discard(player, instance)
        for effect in template["onPlay"]:
            if game["phase"] == "main":
                apply_effect(game, side, effect, lane)
        return None

    # старая карта в слоте - в сброс
    slot = "unit" if template["type"] == "unit" else "building"
    old = player["lanes"][lane][slot]
    if old:
        to_discard(player, old)
        add_log(game, f"{card(old)['name']} заменён и уходит в сброс")
    instance.update(state="ready", damage=0, tempAttack=0, attackMod=0)
    player["lanes"][lane][slot] = instance
    add_log(game, f"{player['name']} выставляет \"{template['name']}\" в зону {lane + 1}")
    for effect in template["onPlay"]:
        if game["phase"] == "main":
            apply_effect(game, side, effect, lane)
    return None


def draw_for_action(game, side):
    player = game["players"][side]
    if game["phase"] != "main" or game["active"] != side:
        return "Сейчас не ваш ход"
    if player["actions"] < 1:
        return "Нет действий"
    if not player["deck"]:
        return "Колода пуста"
    player["actions"] -= 1
    draw_cards(player, 1)
    add_log(game, f"{player['name']} берёт карту за действие")
    return None


# --- форсаж ---


def can_flip(game, side, lane, slot):
    instance = game["players"][side]["lanes"][lane][slot]
    return (
        instance is not None
        and game["phase"] == "main"
        and game["active"] == side
        and instance["state"] == "ready"
        and len(card(instance)["onFlip"]) > 0
        and not is_first_turn_limited(game)
        and effects_ok(game, side, card(instance)["onFlip"], lane)
    )


def flip_card(game, side, lane, slot):
    if not can_flip(game, side, lane, slot):
        return "Форсаж сейчас нельзя"
    instance = game["players"][side]["lanes"][lane][slot]
    instance["state"] = "flipped"
    add_log(game, f"{game['players'][side]['name']}: форсаж \"{card(instance)['name']}\"")
    for effect in card(instance)["onFlip"]:
        if game["phase"] == "main":
            apply_effect(game, side, effect, lane)
    return None


def has_moves_left(game, side):
    # осталось ли что делать. нет = ход завершится сам
    player = game["players"][side]
    if player["actions"] > 0 and player["deck"]:
        return True
    for instance in player["hand"]:
        if why_cannot_play(game, side, instance) is None:
            return True
    for lane in range(LANES):
        if can_flip(game, side, lane, "unit") or can_flip(game, side, lane, "building"):
            return True
    return False


# --- ход и бой ---


def check_winner(game):
    dead = [side for side in (0, 1) if game["players"][side]["hp"] <= 0]
    if not dead:
        return
    game["phase"] = "finished"
    if len(dead) == 2:
        # оба в ноль = победа того, кто ходит ("Тотальный демонтаж")
        game["winner"] = game["active"]
        game["totalWin"] = True
    else:
        game["winner"] = other(dead[0])


def start_turn(game, side):
    player = game["players"][side]
    game["active"] = side
    game["turnNumber"] += 1
    game["phase"] = "main"
    player["actions"] = ACTIONS_PER_TURN
    for slot in player["lanes"]:
        for kind in ("unit", "building"):
            if slot[kind]:
                slot[kind]["state"] = "ready"
    draw_cards(player, 1)
    add_log(game, f"Ход {game['turnNumber']}: ходит {player['name']}")


def start_game(game):
    # после монеты
    start_turn(game, game["firstPlayer"])


def attack(game, side, lane):
    # бьём того, кто напротив, или штаб
    enemy = game["players"][other(side)]
    attacker = unit_at(game, side, lane)
    defender = unit_at(game, other(side), lane)
    attacker["state"] = "attacked"
    power = attack_of(attacker)

    if defender is None:
        enemy["hp"] -= power
        add_log(game, f"{card(attacker)['name']} бьёт штаб {enemy['name']} на {power}")
        return

    # одновременно: урон получают оба, даже если оба умрут
    answer = attack_of(defender)
    defender["damage"] += power
    attacker["damage"] += answer
    add_log(game, f"{card(attacker)['name']} бьёт {card(defender)['name']}: {power} / {answer}")
    if health_left(game, other(side), lane) <= 0:
        kill_unit(game, other(side), lane)
    if health_left(game, side, lane) <= 0:
        kill_unit(game, side, lane)


def finish_turn(game, side):
    # "Завершить ход": готовые юниты бьют слева направо, потом ход сопернику
    if game["phase"] != "main" or game["active"] != side:
        return "Сейчас не ваш ход"
    if not is_first_turn_limited(game):
        for lane in range(LANES):
            unit = unit_at(game, side, lane)
            if unit is None or unit["state"] != "ready" or is_blocked(game, side, lane):
                continue
            attack(game, side, lane)
            check_winner(game)
            if game["phase"] == "finished":
                return None

    # бонусы хода и действия сгорают
    player = game["players"][side]
    for slot in player["lanes"]:
        if slot["unit"]:
            slot["unit"]["tempAttack"] = 0
    player["actions"] = 0
    start_turn(game, other(side))
    return None


def surrender(game, side):
    if game["phase"] == "finished":
        return
    game["phase"] = "finished"
    game["winner"] = other(side)
    add_log(game, f"{game['players'][side]['name']} сдаётся")


# --- рейтинг ---

ELO_K = 32  # насколько сильно меняется рейтинг за 1 матч


def elo_delta(winner_elo, loser_elo):
    # как в шахматах: ожидаемый результат победителя, остаток * K
    # равные: +16/-16. победил слабый сильного - получает больше
    expected = 1 / (1 + 10 ** ((loser_elo - winner_elo) / 400))
    return max(1, round(ELO_K * (1 - expected)))


# --- бот ---


def bot_wants(game, side, template):
    # не тратить карту впустую: ремонт при целом штабе, усиление без юнитов
    kinds = [effect["kind"] for effect in template["onPlay"]]
    if template["type"] != "spell":
        return True
    if "repair_hq" in kinds and game["players"][side]["hp"] > MAX_HP - 4:
        return False
    if "boost_all" in kinds:
        units = [lane for lane in range(LANES) if unit_at(game, side, lane)]
        return len(units) >= 2
    return True


def bot_step(game, side):
    # 1 вызов = 1 действие. False = делать нечего, пора завершать ход
    bot = game["players"][side]
    enemy_side = other(side)

    for instance in list(bot["hand"]):
        if why_cannot_play(game, side, instance):
            continue
        template = card(instance)
        if not bot_wants(game, side, template):
            continue
        lanes = valid_lanes(game, side, instance)
        if template["type"] == "spell" and not needs_lane(template):
            play_card(game, side, instance["instanceId"], None)
            return True
        if template["type"] == "spell":
            kinds = [effect["kind"] for effect in template["onPlay"]]
            if "sacrifice_own" in kinds:
                # жертвуем самого слабого
                lane = min(lanes, key=lambda i: attack_of(unit_at(game, side, i)))
            else:
                # бьём по самому сильному юниту
                def enemy_power(i):
                    unit = unit_at(game, enemy_side, i)
                    return attack_of(unit) if unit else 0

                lane = max(lanes, key=enemy_power)
            play_card(game, side, instance["instanceId"], lane)
            return True
        # юниты и постройки только в пустые места, свои не заменяем
        slot = "unit" if template["type"] == "unit" else "building"
        free = [i for i in lanes if bot["lanes"][i][slot] is None]
        if free:
            play_card(game, side, instance["instanceId"], free[0])
            return True

    if bot["actions"] > 0 and bot["deck"]:
        draw_for_action(game, side)
        return True

    # форсаж построек всегда, юнитов - подрывника при цели
    # или если юнит всё равно не может атаковать (завеса напротив)
    for lane in range(LANES):
        if can_flip(game, side, lane, "building"):
            flip_card(game, side, lane, "building")
            return True
        unit = unit_at(game, side, lane)
        useful = unit and (unit["cardId"] == "sapper" or is_blocked(game, side, lane))
        if useful and can_flip(game, side, lane, "unit"):
            flip_card(game, side, lane, "unit")
            return True
    return False


# --- что видит игрок ---


def card_view(template):
    # шаблон для фронта: без внутренних списков эффектов
    return {
        "id": template["id"],
        "name": template["name"],
        "type": template["type"],
        "cost": template["cost"],
        "landType": template["landType"],
        "attack": template.get("attack"),
        "defense": template.get("defense"),
        "text": template["text"],
        "hasFlip": len(template["onFlip"]) > 0,
        "needsLane": template["type"] == "spell" and needs_lane(template),
    }


def instance_view(instance):
    return {**instance, "card": card_view(card(instance))}


def board_view(game, side, viewer):
    lanes = []
    for lane in range(LANES):
        slot = game["players"][side]["lanes"][lane]
        result = {"unit": None, "building": None}
        for kind in ("unit", "building"):
            instance = slot[kind]
            if instance is None:
                continue
            view = instance_view(instance)
            if kind == "unit":
                view["attack"] = attack_of(instance)
                view["health"] = health_left(game, side, lane)
                view["blocked"] = is_blocked(game, side, lane)
            view["canFlip"] = viewer == side and can_flip(game, side, lane, kind)
            result[kind] = view
        lanes.append(result)
    return lanes


def player_view(game, side, viewer):
    # viewer - кто смотрит (None = зритель). чужую руку и любую колоду не показываем
    player = game["players"][side]
    hand = []
    if viewer == side:
        for instance in player["hand"]:
            view = instance_view(instance)
            reason = why_cannot_play(game, side, instance)
            view["reason"] = reason
            view["lanes"] = valid_lanes(game, side, instance) if reason is None else []
            hand.append(view)
    return {
        "name": player["name"],
        "deckName": player["deckName"],
        "cardBack": player["cardBack"],
        "hp": player["hp"],
        "actions": player["actions"],
        "deckCount": len(player["deck"]),
        "handCount": len(player["hand"]),
        "hand": hand,
        "discard": [instance_view(c) for c in player["discard"]],
        "lands": player["lands"],
        "lanes": board_view(game, side, viewer),
    }


def game_view(game, side, spectator=False):
    # side - за кого смотрим ("me"). зритель смотрит со стороны игрока 0
    viewer = None if spectator else side

    def relative(value):
        if value is None:
            return None
        return "me" if value == side else "opponent"

    return {
        "players": {
            "me": player_view(game, side, viewer),
            "opponent": player_view(game, other(side), viewer),
        },
        "active": relative(game["active"]),
        "firstPlayer": relative(game["firstPlayer"]),
        "turnNumber": game["turnNumber"],
        "phase": game["phase"],
        "winner": relative(game["winner"]),
        "totalWin": game["totalWin"],
        "log": game["log"],
        "spectator": spectator,
        "autoEnding": (
            not spectator
            and game["phase"] == "main"
            and game["active"] == side
            and not has_moves_left(game, side)
        ),
    }
