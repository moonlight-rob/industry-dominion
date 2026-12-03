import { apiRequest } from './client'

export type Friend = {
  username: string
  elo: number
  online: boolean
}

export type FriendsData = {
  friends: Friend[]
  // заявки к нам
  incoming: string[]
  // наши заявки, ждут ответа
  outgoing: string[]
}

export function friendsRequest() {
  return apiRequest<FriendsData>('/api/friends')
}

export function sendFriendRequest(username: string) {
  return apiRequest<{ status: string }>('/api/friends/request', { method: 'POST', body: { username } })
}

export function acceptFriend(username: string) {
  return apiRequest<{ status: string }>('/api/friends/accept', { method: 'POST', body: { username } })
}

// удалить друга, отклонить или отозвать заявку
export function removeFriend(username: string) {
  return apiRequest<{ status: string }>('/api/friends/remove', { method: 'POST', body: { username } })
}

export function notificationsRequest() {
  return apiRequest<{ friend_requests: number; coins: number }>('/api/notifications')
}
