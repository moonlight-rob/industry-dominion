import { apiRequest } from './client'

export type ShopItem = {
  id: string
  kind: 'frame' | 'back' | 'emote'
  value: string
  name: string
  price: number
  owned: boolean
  equipped: boolean
}

export type ShopData = {
  coins: number
  items: ShopItem[]
  // монеты за матч: [победа, поражение]
  rewards: Record<'bot' | 'casual' | 'rank', [number, number]>
}

export function shopRequest() {
  return apiRequest<ShopData>('/api/shop')
}

export function buyItem(item: string) {
  return apiRequest<{ coins: number }>('/api/shop/buy', { method: 'POST', body: { item } })
}

// "frame-none" / "back-default" - снять
export function equipItem(item: string) {
  return apiRequest<{ frame: string; card_back: string }>('/api/shop/equip', { method: 'POST', body: { item } })
}
