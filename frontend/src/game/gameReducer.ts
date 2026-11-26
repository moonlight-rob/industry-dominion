import { botStep } from './bot'
import {
  createGame,
  drawForAction,
  finishTurn,
  flipCard,
  playCard,
  startGame,
  surrender,
  timeoutTurn,
} from './engine'
import type { GameState } from './types'

// всё, что стол шлёт в dispatch
export type GameAction =
  | { type: 'start' }
  | { type: 'play'; instanceId: string; lane: number | null }
  | { type: 'draw' }
  | { type: 'flip'; lane: number; slot: 'unit' | 'building' }
  | { type: 'endTurn' }
  | { type: 'botStep' }
  | { type: 'timeout' }
  | { type: 'surrender' }
  | { type: 'restart'; myName: string; opponentName: string }

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'start':
      return state.phase === 'coin' ? startGame(state) : state
    case 'play':
      return playCard(state, 'me', action.instanceId, action.lane)
    case 'draw':
      return drawForAction(state, 'me')
    case 'flip':
      return flipCard(state, 'me', action.lane, action.slot)
    case 'endTurn':
      return finishTurn(state, 'me')
    case 'botStep':
      return state.active === 'opponent' ? botStep(state) : state
    case 'timeout':
      return timeoutTurn(state)
    case 'surrender':
      return state.phase === 'finished' ? state : surrender(state, 'me')
    case 'restart':
      return createGame(action.myName, action.opponentName)
  }
}
