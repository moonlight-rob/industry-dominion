import { apiRequest } from './client'

// строка таблицы: колода, карта или режим
export type StatRow = {
  name: string
  games: number
  wins: number
  winrate: number
}

export type Stats = {
  me: {
    matches: number
    avg_duration_sec: number
    modes: StatRow[]
    decks: StatRow[]
    cards: StatRow[]
  }
}

export function statsRequest() {
  return apiRequest<Stats>('/api/stats')
}
