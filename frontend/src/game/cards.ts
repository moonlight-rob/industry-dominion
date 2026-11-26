import type { CardLandType, CardTemplate, LandType } from './types'

// все карты наши, не из оригинала
export const CARDS: Record<string, CardTemplate> = {
  // универсальные
  stoker: {
    id: 'stoker',
    name: 'Кочегар',
    type: 'unit',
    cost: 0,
    landType: 'any',
    attack: 1,
    defense: 1,
    text: 'Простой рабочий. Выходит бесплатно.',
  },
  mechanic: {
    id: 'mechanic',
    name: 'Механик',
    type: 'unit',
    cost: 1,
    landType: 'any',
    attack: 2,
    defense: 2,
    text: 'Форсаж: взять 1 карту.',
    onFlip: { kind: 'draw', amount: 1 },
  },
  rush: {
    id: 'rush',
    name: 'Аврал',
    type: 'spell',
    cost: 1,
    landType: 'any',
    text: 'Взять 2 карты.',
    onPlay: { kind: 'draw', amount: 2 },
  },

  crane: {
    id: 'crane',
    name: 'Подъёмный кран',
    type: 'unit',
    cost: 2,
    landType: 'any',
    attack: 2,
    defense: 4,
    text: 'Медленный, но поднимет кого угодно.',
  },
  blueprint: {
    id: 'blueprint',
    name: 'Свежий чертёж',
    type: 'spell',
    cost: 0,
    landType: 'any',
    text: 'Взять 1 карту.',
    onPlay: { kind: 'draw', amount: 1 },
  },
  smokestack: {
    id: 'smokestack',
    name: 'Дымовая труба',
    type: 'building',
    cost: 1,
    landType: 'any',
    text: 'Форсаж: нанести 1 урон штабу соперника.',
    onFlip: { kind: 'damage_hq', amount: 1 },
  },

  // уголь (агрессия)
  hammer: {
    id: 'hammer',
    name: 'Паровой молот',
    type: 'unit',
    cost: 1,
    landType: 'coal',
    attack: 3,
    defense: 1,
    text: 'Бьёт сильно, но долго не живёт.',
  },
  stormer: {
    id: 'stormer',
    name: 'Угольный штурмовик',
    type: 'unit',
    cost: 2,
    landType: 'coal',
    attack: 4,
    defense: 2,
    text: 'Пыль, жар и никакой пощады.',
  },
  boiler: {
    id: 'boiler',
    name: 'Котельная',
    type: 'building',
    cost: 1,
    landType: 'coal',
    text: 'Форсаж: юнит в этой зоне получает +2 к атаке до конца хода.',
    onFlip: { kind: 'boost_lane', amount: 2 },
  },
  barrage: {
    id: 'barrage',
    name: 'Артобстрел',
    type: 'spell',
    cost: 2,
    landType: 'coal',
    text: 'Нанести 3 урона штабу соперника.',
    onPlay: { kind: 'damage_hq', amount: 3 },
  },

  // сталь (оборона)
  welder: {
    id: 'welder',
    name: 'Сварщик',
    type: 'unit',
    cost: 1,
    landType: 'steel',
    attack: 2,
    defense: 3,
    text: 'Держит удар и чинит что попало.',
  },
  guard: {
    id: 'guard',
    name: 'Клёпаный страж',
    type: 'unit',
    cost: 2,
    landType: 'steel',
    attack: 2,
    defense: 5,
    text: 'Стена из заклёпок и упрямства.',
  },
  workshop: {
    id: 'workshop',
    name: 'Ремонтный цех',
    type: 'building',
    cost: 1,
    landType: 'steel',
    text: 'Форсаж: снять 1 урон со всех своих юнитов.',
    onFlip: { kind: 'repair_all', amount: 1 },
  },
  patch: {
    id: 'patch',
    name: 'Заплатка',
    type: 'spell',
    cost: 1,
    landType: 'steel',
    text: 'Вернуть штабу 3 прочности (не больше 25).',
    onPlay: { kind: 'repair_hq', amount: 3 },
  },

  // нефть (мобильность)
  courier: {
    id: 'courier',
    name: 'Мотокурьер',
    type: 'unit',
    cost: 1,
    landType: 'oil',
    attack: 3,
    defense: 2,
    text: 'Доставит что угодно. Особенно неприятности.',
  },
  armortrain: {
    id: 'armortrain',
    name: 'Бронепоезд',
    type: 'unit',
    cost: 2,
    landType: 'oil',
    attack: 4,
    defense: 3,
    text: 'Остановить его сложнее, чем разогнать.',
  },
  tanker: {
    id: 'tanker',
    name: 'Цистерна',
    type: 'unit',
    cost: 1,
    landType: 'oil',
    attack: 1,
    defense: 4,
    text: 'Толстые стенки, полный бак.',
  },
  derrick: {
    id: 'derrick',
    name: 'Нефтевышка',
    type: 'building',
    cost: 1,
    landType: 'oil',
    text: 'Форсаж: взять 1 карту.',
    onFlip: { kind: 'draw', amount: 1 },
  },

  // химия (ослабление)
  poisoner: {
    id: 'poisoner',
    name: 'Химик-отравитель',
    type: 'unit',
    cost: 1,
    landType: 'chem',
    attack: 2,
    defense: 2,
    text: 'Форсаж: нанести 1 урон штабу соперника.',
    onFlip: { kind: 'damage_hq', amount: 1 },
  },
  acidgolem: {
    id: 'acidgolem',
    name: 'Кислотный голем',
    type: 'unit',
    cost: 2,
    landType: 'chem',
    attack: 3,
    defense: 4,
    text: 'Шипит, дымит и разъедает броню.',
  },
  gasmask: {
    id: 'gasmask',
    name: 'Боец в противогазе',
    type: 'unit',
    cost: 1,
    landType: 'chem',
    attack: 2,
    defense: 3,
    text: 'Дышит тем, от чего другие падают.',
  },
  fog: {
    id: 'fog',
    name: 'Ядовитый туман',
    type: 'spell',
    cost: 2,
    landType: 'chem',
    text: 'Нанести 3 урона штабу соперника.',
    onPlay: { kind: 'damage_hq', amount: 3 },
  },
}

// колода: карта + копии (макс 3 копии, от 40 карт)
type DeckList = { cardId: string; copies: number }[]

export const MY_DECK: DeckList = [
  { cardId: 'stoker', copies: 3 },
  { cardId: 'mechanic', copies: 3 },
  { cardId: 'crane', copies: 3 },
  { cardId: 'rush', copies: 3 },
  { cardId: 'blueprint', copies: 2 },
  { cardId: 'hammer', copies: 3 },
  { cardId: 'stormer', copies: 3 },
  { cardId: 'boiler', copies: 3 },
  { cardId: 'barrage', copies: 3 },
  { cardId: 'welder', copies: 3 },
  { cardId: 'guard', copies: 3 },
  { cardId: 'workshop', copies: 3 },
  { cardId: 'patch', copies: 2 },
  { cardId: 'smokestack', copies: 3 },
]

export const MY_LANDS: LandType[] = ['coal', 'coal', 'steel', 'steel']

export const OPPONENT_DECK: DeckList = [
  { cardId: 'stoker', copies: 3 },
  { cardId: 'mechanic', copies: 3 },
  { cardId: 'crane', copies: 3 },
  { cardId: 'rush', copies: 3 },
  { cardId: 'blueprint', copies: 2 },
  { cardId: 'courier', copies: 3 },
  { cardId: 'armortrain', copies: 3 },
  { cardId: 'tanker', copies: 3 },
  { cardId: 'derrick', copies: 3 },
  { cardId: 'poisoner', copies: 3 },
  { cardId: 'acidgolem', copies: 3 },
  { cardId: 'gasmask', copies: 3 },
  { cardId: 'fog', copies: 2 },
  { cardId: 'smokestack', copies: 3 },
]

export const OPPONENT_LANDS: LandType[] = ['oil', 'oil', 'chem', 'chem']

// подписи участков
export const LAND_INFO: Record<CardLandType, { label: string; short: string }> = {
  coal: { label: 'Уголь', short: 'УГ' },
  steel: { label: 'Сталь', short: 'СТ' },
  oil: { label: 'Нефть', short: 'НФ' },
  power: { label: 'Энергия', short: 'ЭН' },
  chem: { label: 'Химия', short: 'ХМ' },
  any: { label: 'Универсальная', short: '*' },
}

export const TYPE_LABEL = {
  unit: 'Юнит',
  building: 'Постройка',
  spell: 'Директива',
}

// 4 базовые эмоции, чата нет
export const EMOTES = ['Ха-ха!', 'Грр...', 'Эх...', 'Хм...']
