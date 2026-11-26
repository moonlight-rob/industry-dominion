
// участок = "цвет" карты, any - универсальная
export type LandType = 'coal' | 'steel' | 'oil' | 'power' | 'chem'
export type CardLandType = LandType | 'any'

export type CardType = 'unit' | 'building' | 'spell'

// эффекты карт (пока 5)
export type Effect =
  | { kind: 'damage_hq'; amount: number } // урон по штабу
  | { kind: 'draw'; amount: number } // добор
  | { kind: 'repair_all'; amount: number } // ремонт всех своих юнитов
  | { kind: 'repair_hq'; amount: number } // ремонт штаба
  | { kind: 'boost_lane'; amount: number } // +атака в зоне до конца хода

// карта в справочнике
export type CardTemplate = {
  id: string
  name: string
  type: CardType
  cost: number
  landType: CardLandType
  attack?: number
  defense?: number
  text: string
  // директива при розыгрыше
  onPlay?: Effect
  // форсаж
  onFlip?: Effect
}

// экземпляр карты в матче
export type CardInstance = {
  instanceId: string
  cardId: string
  state: 'ready' | 'flipped' | 'attacked'
  damage: number
  // +атака до конца хода
  tempAttack: number
}

export type Land = {
  landType: LandType
  disabled: boolean
}

export type Lane = {
  unit: CardInstance | null
  building: CardInstance | null
}

export type Side = 'me' | 'opponent'

export type PlayerState = {
  name: string
  hp: number
  actions: number
  deck: CardInstance[]
  hand: CardInstance[]
  discard: CardInstance[]
  lands: Land[]
  lanes: Lane[]
}

export type Phase = 'coin' | 'main' | 'finished'

export type GameState = {
  players: Record<Side, PlayerState>
  active: Side
  firstPlayer: Side
  turnNumber: number
  phase: Phase
  winner: Side | null
  log: string[]
}
