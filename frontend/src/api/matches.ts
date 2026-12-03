import { apiRequest } from './client'

export type MatchMode = 'bot' | 'casual' | 'rank'

// матч глазами текущего игрока
export type MatchSummary = {
  id: number
  mode: MatchMode
  result: 'win' | 'lose'
  opponent: string
  date: string
  turns: number
  duration_sec: number
  my_hp: number
  opponent_hp: number
  elo_change: number
  deck: string
}

export type MatchDetails = MatchSummary & {
  log: string[]
}

export function myMatchesRequest() {
  return apiRequest<MatchSummary[]>('/api/matches')
}

export function matchRequest(id: number) {
  return apiRequest<MatchDetails>(`/api/matches/${id}`)
}

export const modeText: Record<MatchMode, string> = {
  bot: 'С ботом',
  casual: 'Обычный',
  rank: 'Рейтинговый',
}
