# тесты правил. запуск: cd backend && python -m pytest
import game as rules
from cards import DECKS


def new_turn(hand_ids):
    # мой ход (не первый), рука задана
    game = rules.create_game(rules.make_player("Я", DECKS["steam"]), rules.make_player("Бот", DECKS["chem"]))
    rules.start_game(game)
    game["active"] = 0
    game["turnNumber"] = 2
    game["players"][0]["actions"] = 2
    game["players"][0]["hand"] = [rules.make_instance(card_id) for card_id in hand_ids]
    return game


def test_unit_goes_to_lane_and_costs_actions():
    game = new_turn(["stormer"])
    card_id = game["players"][0]["hand"][0]["instanceId"]
    assert rules.play_card(game, 0, card_id, 1) is None
    assert game["players"][0]["lanes"][1]["unit"]["cardId"] == "stormer"
    assert game["players"][0]["actions"] == 0


def test_end_turn_attacks_hq_left_to_right():
    game = new_turn([])
    # 2 молота по 3, напротив пусто = 6 по штабу
    game["players"][0]["lanes"][0]["unit"] = rules.make_instance("hammer")
    game["players"][0]["lanes"][3]["unit"] = rules.make_instance("hammer")
    rules.finish_turn(game, 0)
    assert game["players"][1]["hp"] == 19
    assert game["active"] == 1


def test_sabotage_blocks_cards_of_that_land():
    # химия против пара: у пара участки уголь, уголь, сталь, сталь
    game = rules.create_game(rules.make_player("Химик", DECKS["chem"]), rules.make_player("Кочегар", DECKS["steam"]))
    rules.start_game(game)
    game["active"] = 0
    game["turnNumber"] = 2
    game["players"][0]["actions"] = 2
    sabotage = rules.make_instance("sabotage")
    game["players"][0]["hand"] = [sabotage]
    # глушим угольный участок в зоне 0
    assert rules.play_card(game, 0, sabotage["instanceId"], 0) is None
    assert game["players"][1]["lands"][0]["disabled"] is True

    # теперь у пара 1 рабочий уголь, штурмовик за 2 не играется
    rules.finish_turn(game, 0)
    stormer = rules.make_instance("stormer")
    game["players"][1]["hand"].append(stormer)
    assert "участков" in rules.why_cannot_play(game, 1, stormer)


def test_elo_is_symmetric_and_favours_underdog():
    assert rules.elo_delta(1500, 1500) == 16
    assert rules.elo_delta(1400, 1600) > rules.elo_delta(1600, 1400)
