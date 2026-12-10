# прогон боёв бот против бота, чтобы проверить баланс карт
# запуск: python3 tools/balance/simulate.py [боёв на пару колод]
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "backend"))

import game as rules  # noqa: E402
from cards import CARDS, DECKS, MAX_COPIES, MIN_DECK, deck_problem  # noqa: E402

GAMES = int(sys.argv[1]) if len(sys.argv) > 1 else 100
NEW_CARDS = {
    "foreman", "toolbox", "riveter", "bastion", "forge", "emergency", "acidrain", "lab",
    "dragster", "refinery", "fueltank", "lineman", "tesla", "dynamo", "generator",
    "spark", "surge", "shortcircuit",
}


def auto_deck(deck_id, name, lands):
    # все карты под эти участки + универсальные, копии добавляем по кругу до 40
    types = set(lands) | {"any"}
    pool = [card_id for card_id, card in CARDS.items() if card["landType"] in types]
    copies = {card_id: 0 for card_id in pool}
    while sum(copies.values()) < MIN_DECK:
        added = False
        for card_id in pool:
            if copies[card_id] < MAX_COPIES and sum(copies.values()) < MIN_DECK:
                copies[card_id] += 1
                added = True
        if not added:
            raise ValueError(f"{name}: карт не хватает на {MIN_DECK}")
    problem = deck_problem(name, lands, copies)
    assert problem is None, problem
    return {"id": deck_id, "name": name, "lands": lands, "cards": list(copies.items())}


TEST_DECKS = [
    DECKS["steam"],
    DECKS["chem"],
    auto_deck("pw-st", "Энергия+Сталь", ["power", "power", "steel", "steel"]),
    auto_deck("pw-co", "Энергия+Уголь", ["power", "power", "coal", "coal"]),
    auto_deck("pw-oi", "Энергия+Нефть", ["power", "power", "oil", "oil"]),
    auto_deck("st-oi", "Сталь+Нефть", ["steel", "steel", "oil", "oil"]),
    auto_deck("co-ch", "Уголь+Химия", ["coal", "coal", "chem", "chem"]),
]

# какие карты кто сыграл в этом бою
played = [set(), set()]
original_play = rules.play_card


def tracking_play(game, side, instance_id, lane):
    player = game["players"][side]
    instance = next((c for c in player["hand"] if c["instanceId"] == instance_id), None)
    result = original_play(game, side, instance_id, lane)
    if result is None and instance:
        played[side].add(instance["cardId"])
    return result


rules.play_card = tracking_play


def run_game(deck_a, deck_b):
    played[0].clear()
    played[1].clear()
    game = rules.create_game(rules.make_player("A", deck_a), rules.make_player("B", deck_b))
    rules.start_game(game)
    for _ in range(200):
        side = game["active"]
        steps = 0
        while game["phase"] == "main" and rules.bot_step(game, side) and steps < 50:
            steps += 1
        if game["phase"] != "main":
            break
        rules.finish_turn(game, side)
        if game["phase"] != "main":
            break
    return game


def main():
    deck_wins = defaultdict(int)
    deck_games = defaultdict(int)
    pair_result = {}
    card_played = defaultdict(int)
    card_won = defaultdict(int)
    first_wins = total = draws = 0
    turns = []

    for i, deck_a in enumerate(TEST_DECKS):
        for deck_b in TEST_DECKS[i + 1:]:
            wins_a = 0
            for _ in range(GAMES):
                game = run_game(deck_a, deck_b)
                total += 1
                winner = game["winner"]
                if winner is None:
                    draws += 1
                    continue
                turns.append(game["turnNumber"])
                if winner == game["firstPlayer"]:
                    first_wins += 1
                win_deck = (deck_a, deck_b)[winner]
                deck_wins[win_deck["name"]] += 1
                wins_a += winner == 0
                for side in (0, 1):
                    for card_id in played[side]:
                        card_played[card_id] += 1
                        card_won[card_id] += side == winner
            deck_games[deck_a["name"]] += GAMES
            deck_games[deck_b["name"]] += GAMES
            pair_result[(deck_a["name"], deck_b["name"])] = wins_a

    print(f"Боёв: {total}, без итога: {draws}, первый ходящий побеждает: {first_wins * 100 // max(1, total - draws)}%")
    print(f"Средняя длина боя: {sum(turns) / max(1, len(turns)):.1f} ходов\n")
    print("Колоды (процент побед):")
    for name in sorted(deck_games, key=lambda n: -deck_wins[n] / deck_games[n]):
        print(f"  {name:22} {deck_wins[name] * 100 / deck_games[name]:5.1f}%")
    print(f"\nПары (победы первой колоды из {GAMES}):")
    for (a, b), wins in pair_result.items():
        print(f"  {a:22} vs {b:22} {wins}")
    print("\nКарты: процент побед стороны, которая её сыграла (* - новая)")
    for card_id in sorted(card_played, key=lambda c: -card_won[c] / card_played[c]):
        mark = "*" if card_id in NEW_CARDS else " "
        rate = card_won[card_id] * 100 / card_played[card_id]
        print(f"  {mark} {CARDS[card_id]['name']:24} {rate:5.1f}%  (в {card_played[card_id]} боях)")


if __name__ == "__main__":
    main()
