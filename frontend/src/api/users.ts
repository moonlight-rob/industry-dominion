import { apiRequest } from './client'

// как мы связаны с игроком
export type FriendStatus = 'me' | 'friends' | 'outgoing' | 'incoming' | 'none'

export type Profile = {
  username: string
  elo: number
  created_at: string
  online: boolean
  // только бои с людьми
  matches: number
  wins: number
  bot_matches: number
  bot_wins: number
  friend_status: FriendStatus
  frame: string
  // 0 - аватара нет
  avatar_version: number
}

export type Leader = {
  username: string
  elo: number
  matches: number
  wins: number
}

export function profileRequest(username: string) {
  return apiRequest<Profile>(`/api/users/${encodeURIComponent(username)}`)
}

// адрес картинки. v меняется после загрузки новой, чтобы браузер не показывал старую из кэша
export function avatarUrl(username: string, version: number) {
  return `/api/avatar/${encodeURIComponent(username)}?v=${version}`
}

// image - data:image/...;base64,...
export function uploadAvatar(image: string) {
  return apiRequest<{ avatar_version: number }>('/api/avatar', { method: 'POST', body: { image } })
}

export function deleteAvatar() {
  return apiRequest<{ avatar_version: number }>('/api/avatar/delete', { method: 'POST' })
}

export function leaderboardRequest() {
  return apiRequest<Leader[]>('/api/leaderboard')
}
