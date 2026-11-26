import { describe, expect, it } from 'vitest'
import { createGame, finishTurn, playCard, startGame } from '../game/engine'
import type { CardInstance, GameState } from '../game/types'

function makeCard(cardId: string, id = cardId): CardInstance {
  return { instanceId: id, cardId, state: 'ready', damage: 0, tempAttack: 0 }
}

// мой ход (не первый), рука задана
function myTurn(hand: CardInstance[]): GameState {
  const game = startGame(createGame('Я', 'Бот'))
  game.active = 'me'
  game.turnNumber = 2
  game.players.me.actions = 2
  game.players.me.hand = hand
  return game
}

describe('игра', () => {
  it('юнит выкладывается в зону и тратит действия', () => {
    const game = myTurn([makeCard('stormer')])
    const next = playCard(game, 'me', 'stormer', 1)
    expect(next.players.me.lanes[1].unit?.cardId).toBe('stormer')
    expect(next.players.me.actions).toBe(0)
  })

  it('"Завершить ход" сам проводит бой и передаёт ход', () => {
    const game = myTurn([])
    // 2 молота по 3, напротив пусто = 6 по штабу
    game.players.me.lanes[0].unit = makeCard('hammer', 'h1')
    game.players.me.lanes[3].unit = makeCard('hammer', 'h2')
    const next = finishTurn(game, 'me')
    expect(next.players.opponent.hp).toBe(19)
    expect(next.active).toBe('opponent')
  })
})
