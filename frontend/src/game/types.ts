// всё, что присылает сервер про матч. правила считает сервер, фронт только рисует

export type LandType = 'coal' | 'steel' | 'oil' | 'power' | 'chem'
export type CardLandType = LandType | 'any'
export type CardType = 'unit' | 'building' | 'spell'
export type Side = 'me' | 'opponent'

// шаблон карты
export type CardInfo = {
  id: string
  name: string
  type: CardType
  cost: number
  landType: CardLandType
  attack: number | null
  defense: number | null
  text: string
  hasFlip: boolean
  // директиву бросают в зону
  needsLane: boolean
}

// карта в матче
export type CardInstance = {
  instanceId: string
  cardId: string
  state: 'ready' | 'flipped' | 'attacked'
  damage: number
  tempAttack: number
  attackMod: number
  card: CardInfo
  // только у юнитов на поле: итог с бонусами
  attack?: number
  health?: number
  blocked?: boolean
  // только у моих карт на поле
  canFlip?: boolean
  // только у моей руки: null = можно сыграть
  reason?: string | null
  // куда можно бросить
  lanes?: number[]
}

export type Land = {
  landType: LandType
  disabled: boolean
}

export type Lane = {
  unit: CardInstance | null
  building: CardInstance | null
}

export type PlayerView = {
  name: string
  deckName: string
  // рубашка из магазина
  cardBack: string
  hp: number
  actions: number
  deckCount: number
  handCount: number
  // у соперника пусто
  hand: CardInstance[]
  discard: CardInstance[]
  lands: Land[]
  lanes: Lane[]
}

export type GameView = {
  gameId: string
  mode: 'bot' | 'casual' | 'rank'
  players: Record<Side, PlayerView>
  active: Side
  firstPlayer: Side
  turnNumber: number
  phase: 'coin' | 'main' | 'finished'
  winner: Side | null
  totalWin: boolean
  log: string[]
  spectator: boolean
  // мой ход, но делать нечего - сервер сам завершит
  autoEnding: boolean
  secondsLeft: number
  turnSeconds: number
  eloChange: number | null
  coinsEarned: number | null
  // кто-то отключился
  paused: { who: Side; secondsLeft: number } | null
}
