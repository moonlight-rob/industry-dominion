import {
  canFlip,
  card,
  drawForAction,
  finishTurn,
  flipCard,
  playCard,
  whyCannotPlay,
} from './engine'
import type { GameState } from './types'

// бот. 1 вызов = 1 действие, иначе стол не успеет показать
export function botStep(state: GameState): GameState {
  const side = 'opponent'
  const bot = state.players[side]

  if (state.phase !== 'main') return state

  // 1. сыграть карту
  for (const instance of bot.hand) {
    if (whyCannotPlay(state, side, instance)) continue
    const template = card(instance)
    if (template.type === 'spell') {
      return playCard(state, side, instance.instanceId, null)
    }
    // только в пустые места, свои не заменяем
    const slot = template.type === 'unit' ? 'unit' : 'building'
    const freeLane = bot.lanes.findIndex((lane) => lane[slot] === null)
    if (freeLane !== -1) {
      return playCard(state, side, instance.instanceId, freeLane)
    }
  }

  // 2. нечего играть - добор
  if (bot.actions > 0) {
    return drawForAction(state, side)
  }

  // 3. форсаж только построек, юниты пусть бьют
  for (let laneIndex = 0; laneIndex < bot.lanes.length; laneIndex++) {
    const building = bot.lanes[laneIndex].building
    if (building && canFlip(state, side, building)) {
      return flipCard(state, side, laneIndex, 'building')
    }
  }

  // 4. конец хода
  return finishTurn(state, side)
}
