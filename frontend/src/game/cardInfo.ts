import type { CardLandType } from './types'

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

export const MAX_HP = 25

// 4 базовые эмоции, чата нет. такие же на сервере
export const EMOTES = ['Ха-ха!', 'Грр...', 'Эх...', 'Хм...']
