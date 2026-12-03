import type { CardInfo, LandType } from '../game/types'
import { apiRequest } from './client'

export type Deck = {
  // "steam", "chem" - стартовые, "u12" - своя
  id: string
  name: string
  tactic: string
  lands: LandType[]
  own: boolean
  cards: { card: CardInfo; copies: number }[]
}

// что шлём при сохранении: id карты -> сколько копий
export type DeckInput = {
  name: string
  lands: LandType[]
  cards: Record<string, number>
}

export function decksRequest() {
  return apiRequest<Deck[]>('/api/decks')
}

export function cardsRequest() {
  return apiRequest<CardInfo[]>('/api/cards')
}

export function createDeck(deck: DeckInput) {
  return apiRequest<{ id: string }>('/api/decks', { method: 'POST', body: deck })
}

export function updateDeck(id: string, deck: DeckInput) {
  return apiRequest<{ id: string }>(`/api/decks/${id}`, { method: 'PUT', body: deck })
}

export function deleteDeck(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/decks/${id}`, { method: 'DELETE' })
}
