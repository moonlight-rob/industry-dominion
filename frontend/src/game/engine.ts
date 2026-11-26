import { CARDS, MY_DECK, MY_LANDS, OPPONENT_DECK, OPPONENT_LANDS } from './cards'
import type { CardInstance, Effect, GameState, LandType, PlayerState, Side } from './types'

// правила. всё через копию состояния - для useReducer и тестов

export const MAX_HP = 25
export const ACTIONS_PER_TURN = 2
export const START_HAND = 5
export const LANES = 4

let nextId = 1

function makeDeck(list: { cardId: string; copies: number }[]): CardInstance[] {
  const deck: CardInstance[] = []
  for (const item of list) {
    for (let i = 0; i < item.copies; i++) {
      deck.push({ instanceId: `c${nextId++}`, cardId: item.cardId, state: 'ready', damage: 0, tempAttack: 0 })
    }
  }
  return deck
}

// Фишер-Йетс
function shuffle(cards: CardInstance[]): CardInstance[] {
  const result = [...cards]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

function makePlayer(name: string, deckList: { cardId: string; copies: number }[], lands: LandType[]): PlayerState {
  const deck = shuffle(makeDeck(deckList))
  return {
    name,
    hp: MAX_HP,
    actions: 0,
    hand: deck.slice(0, START_HAND),
    deck: deck.slice(START_HAND),
    discard: [],
    lands: lands.map((landType) => ({ landType, disabled: false })),
    lanes: lands.map(() => ({ unit: null, building: null })),
  }
}

export function other(side: Side): Side {
  return side === 'me' ? 'opponent' : 'me'
}

// новый матч, монета уже брошена
export function createGame(myName: string, opponentName: string): GameState {
  const firstPlayer: Side = Math.random() < 0.5 ? 'me' : 'opponent'
  return {
    players: {
      me: makePlayer(myName, MY_DECK, MY_LANDS),
      opponent: makePlayer(opponentName, OPPONENT_DECK, OPPONENT_LANDS),
    },
    active: firstPlayer,
    firstPlayer,
    turnNumber: 0,
    phase: 'coin',
    winner: null,
    log: [],
  }
}

// помощники

export function card(instance: CardInstance) {
  return CARDS[instance.cardId]
}

// + бонус до конца хода
export function attackOf(unit: CardInstance) {
  return (card(unit).attack ?? 0) + unit.tempAttack
}

export function healthLeft(unit: CardInstance) {
  return (card(unit).defense ?? 0) - unit.damage
}

// ход 1: ни атаки, ни форсажа
export function isFirstTurnLimited(state: GameState) {
  return state.turnNumber === 1
}

function addLog(state: GameState, text: string) {
  state.log.push(text)
}

function drawCards(player: PlayerState, amount: number) {
  for (let i = 0; i < amount; i++) {
    const top = player.deck.shift()
    // пустая колода - не проигрыш
    if (top) player.hand.push(top)
  }
}

// в сброс без урона и бонусов
function toDiscard(player: PlayerState, instance: CardInstance) {
  player.discard.push({ ...instance, state: 'ready', damage: 0, tempAttack: 0 })
}

function checkWinner(state: GameState) {
  for (const side of ['me', 'opponent'] as Side[]) {
    if (state.players[side].hp <= 0) {
      state.phase = 'finished'
      state.winner = other(side)
    }
  }
}

// ход

// всё ready, +1 карта, 2 действия
function startTurn(state: GameState, side: Side) {
  const player = state.players[side]
  state.active = side
  state.turnNumber += 1
  state.phase = 'main'
  player.actions = ACTIONS_PER_TURN
  for (const lane of player.lanes) {
    if (lane.unit) lane.unit.state = 'ready'
    if (lane.building) lane.building.state = 'ready'
  }
  drawCards(player, 1)
  addLog(state, `Ход ${state.turnNumber}: ходит ${player.name}`)
}

// после монеты
export function startGame(state: GameState): GameState {
  const next = structuredClone(state)
  startTurn(next, next.firstPlayer)
  return next
}

function endTurn(state: GameState) {
  const player = state.players[state.active]
  // сгорают бонусы и действия
  for (const lane of player.lanes) {
    if (lane.unit) lane.unit.tempAttack = 0
  }
  player.actions = 0
  startTurn(state, other(state.active))
}

// розыгрыш

// null = можно, иначе причина
export function whyCannotPlay(state: GameState, side: Side, instance: CardInstance): string | null {
  const template = card(instance)
  const player = state.players[side]
  if (state.phase !== 'main' || state.active !== side) return 'Сейчас не ваша основная фаза'
  // cost 0 - всегда можно
  if (template.cost === 0) return null
  if (player.actions < template.cost) return `Нужно действий: ${template.cost}`
  const workingLands = player.lands.filter((land) => !land.disabled)
  const fitting =
    template.landType === 'any' ? workingLands : workingLands.filter((land) => land.landType === template.landType)
  if (fitting.length < template.cost) return `Нужно участков нужного типа: ${template.cost}, есть ${fitting.length}`
  return null
}

// занятое место можно заменить, если там ready
export function canPlaceInLane(state: GameState, side: Side, instance: CardInstance, laneIndex: number) {
  const lane = state.players[side].lanes[laneIndex]
  const occupant = card(instance).type === 'unit' ? lane.unit : lane.building
  return occupant === null || occupant.state === 'ready'
}

function applyEffect(state: GameState, side: Side, effect: Effect, laneIndex: number | null) {
  const player = state.players[side]
  const enemy = state.players[other(side)]
  switch (effect.kind) {
    case 'damage_hq':
      enemy.hp -= effect.amount
      addLog(state, `Штаб ${enemy.name} получает ${effect.amount} урона`)
      break
    case 'draw':
      drawCards(player, effect.amount)
      addLog(state, `${player.name} берёт карт: ${effect.amount}`)
      break
    case 'repair_hq':
      player.hp = Math.min(MAX_HP, player.hp + effect.amount)
      addLog(state, `Штаб ${player.name} восстановлен на ${effect.amount}`)
      break
    case 'repair_all':
      for (const lane of player.lanes) {
        if (lane.unit) lane.unit.damage = Math.max(0, lane.unit.damage - effect.amount)
      }
      addLog(state, `${player.name} чинит своих юнитов`)
      break
    case 'boost_lane': {
      const unit = laneIndex === null ? null : player.lanes[laneIndex].unit
      if (unit) {
        unit.tempAttack += effect.amount
        addLog(state, `${card(unit).name} получает +${effect.amount} к атаке до конца хода`)
      }
      break
    }
  }
  checkWinner(state)
}

export function playCard(state: GameState, side: Side, instanceId: string, laneIndex: number | null): GameState {
  const next = structuredClone(state)
  const player = next.players[side]
  const instance = player.hand.find((c) => c.instanceId === instanceId)
  if (!instance || whyCannotPlay(next, side, instance)) return state
  const template = card(instance)

  if (template.type !== 'spell') {
    if (laneIndex === null || !canPlaceInLane(next, side, instance, laneIndex)) return state
  }

  player.hand = player.hand.filter((c) => c.instanceId !== instanceId)
  player.actions = Math.max(0, player.actions - template.cost)

  if (template.type === 'spell') {
    addLog(next, `${player.name} применяет директиву "${template.name}"`)
    toDiscard(player, instance)
    if (template.onPlay) applyEffect(next, side, template.onPlay, null)
    return next
  }

  // старая карта - в сброс
  const lane = player.lanes[laneIndex!]
  const slot = template.type === 'unit' ? 'unit' : 'building'
  const old = lane[slot]
  if (old) {
    toDiscard(player, old)
    addLog(next, `${card(old).name} заменён и уходит в сброс`)
  }
  lane[slot] = { ...instance, state: 'ready', damage: 0, tempAttack: 0 }
  addLog(next, `${player.name} выставляет "${template.name}" в зону ${laneIndex! + 1}`)
  return next
}

export function drawForAction(state: GameState, side: Side): GameState {
  const player = state.players[side]
  if (state.phase !== 'main' || state.active !== side || player.actions < 1) return state
  const next = structuredClone(state)
  next.players[side].actions -= 1
  drawCards(next.players[side], 1)
  addLog(next, `${player.name} берёт карту за действие`)
  return next
}

// форсаж

export function canFlip(state: GameState, side: Side, instance: CardInstance) {
  return (
    state.phase === 'main' &&
    state.active === side &&
    instance.state === 'ready' &&
    card(instance).onFlip !== undefined &&
    !isFirstTurnLimited(state)
  )
}

export function flipCard(state: GameState, side: Side, laneIndex: number, slot: 'unit' | 'building'): GameState {
  const instance = state.players[side].lanes[laneIndex][slot]
  if (!instance || !canFlip(state, side, instance)) return state
  const next = structuredClone(state)
  const flipped = next.players[side].lanes[laneIndex][slot]!
  flipped.state = 'flipped'
  addLog(next, `${next.players[side].name}: форсаж "${card(flipped).name}"`)
  applyEffect(next, side, card(flipped).onFlip!, laneIndex)
  return next
}

// бой

// бьём того, кто напротив, или штаб
function attack(state: GameState, side: Side, laneIndex: number) {
  const me = state.players[side]
  const enemy = state.players[other(side)]
  const attacker = me.lanes[laneIndex].unit!
  const defender = enemy.lanes[laneIndex].unit
  attacker.state = 'attacked'

  if (!defender) {
    enemy.hp -= attackOf(attacker)
    addLog(state, `${card(attacker).name} бьёт штаб ${enemy.name} на ${attackOf(attacker)}`)
    return
  }

  // одновременно: урон получают оба, даже если оба умрут
  const hitToDefender = attackOf(attacker)
  const hitToAttacker = attackOf(defender)
  defender.damage += hitToDefender
  attacker.damage += hitToAttacker
  addLog(state, `${card(attacker).name} бьёт ${card(defender).name}: ${hitToDefender} / ${hitToAttacker}`)

  if (healthLeft(defender) <= 0) {
    toDiscard(enemy, defender)
    enemy.lanes[laneIndex].unit = null
    addLog(state, `${card(defender).name} уничтожен`)
  }
  if (healthLeft(attacker) <= 0) {
    toDiscard(me, attacker)
    me.lanes[laneIndex].unit = null
    addLog(state, `${card(attacker).name} уничтожен`)
  }
}

// "Завершить ход": все ready юниты бьют слева направо, потом ход сопернику
export function finishTurn(state: GameState, side: Side): GameState {
  if (state.phase !== 'main' || state.active !== side) return state
  const next = structuredClone(state)

  // ход 1 без атаки
  if (!isFirstTurnLimited(next)) {
    for (let i = 0; i < LANES; i++) {
      const unit = next.players[side].lanes[i].unit
      if (!unit || unit.state !== 'ready') continue
      attack(next, side, i)
      checkWinner(next)
      if (next.phase === 'finished') return next
    }
  }

  endTurn(next)
  return next
}

// таймер = та же кнопка
export function timeoutTurn(state: GameState): GameState {
  return finishTurn(state, state.active)
}

export function surrender(state: GameState, side: Side): GameState {
  const next = structuredClone(state)
  next.phase = 'finished'
  next.winner = other(side)
  addLog(next, `${next.players[side].name} сдаётся`)
  return next
}
