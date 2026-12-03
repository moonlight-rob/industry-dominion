import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { cardsRequest, createDeck, decksRequest, deleteDeck, updateDeck, type Deck, type DeckInput } from '../api/decks'
import { DeckEditor } from '../components/decks/DeckEditor'
import { LAND_INFO } from '../game/cardInfo'
import type { CardInfo } from '../game/types'

const MAX_OWN_DECKS = 5

// Колода из списка в вид для редактора: id карты -> копий.
function toInput(deck: Deck, name: string): DeckInput {
  const cards: Record<string, number> = {}
  for (const item of deck.cards) cards[item.card.id] = item.copies
  return { name, lands: deck.lands, cards }
}

export function DecksPage() {
  const [decks, setDecks] = useState<Deck[]>([])
  const [cards, setCards] = useState<CardInfo[]>([])
  // что редактируем: id своей колоды или "new"
  const [editing, setEditing] = useState<{ id: string; start: DeckInput } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  // какую колоду уже нажали удалить (удаляем со второго нажатия)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const load = useCallback(() => {
    decksRequest()
      .then(setDecks)
      .catch(() => {})
  }, [])

  useEffect(() => {
    load()
    cardsRequest()
      .then(setCards)
      .catch(() => {})
  }, [load])

  const ownCount = decks.filter((deck) => deck.own).length

  async function save(deck: DeckInput) {
    if (!editing) return
    setBusy(true)
    setError('')
    try {
      if (editing.id === 'new') await createDeck(deck)
      else await updateDeck(editing.id, deck)
      setEditing(null)
      setMessage(`Колода "${deck.name}" сохранена. Выбрать её можно на странице "Играть".`)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не получилось сохранить')
    }
    setBusy(false)
  }

  async function remove(deck: Deck) {
    // Удаление со второго нажатия, чтобы не промахнуться.
    if (confirmDelete !== deck.id) {
      setConfirmDelete(deck.id)
      return
    }
    setConfirmDelete(null)
    try {
      await deleteDeck(deck.id)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не получилось удалить')
    }
  }

  function startNew(from?: Deck) {
    setMessage('')
    setError('')
    const start: DeckInput = from
      ? toInput(from, `${from.name} (копия)`.slice(0, 32))
      : { name: 'Новая колода', lands: ['coal', 'coal', 'steel', 'steel'], cards: {} }
    setEditing({ id: 'new', start })
  }

  if (editing) {
    return (
      <main className="page">
        <h1 className="page-title">Колоды</h1>
        <DeckEditor
          key={editing.id}
          cards={cards}
          start={editing.start}
          busy={busy}
          error={error}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      </main>
    )
  }

  return (
    <main className="page">
      <h1 className="page-title">Колоды</h1>
      {message && <p className="form-ok">{message}</p>}
      {error && <p className="form-error">{error}</p>}

      <section className="panel">
        <h2>
          Свои колоды ({ownCount} из {MAX_OWN_DECKS})
        </h2>
        <p className="muted small">Все карты доступны всем. Можно начать с нуля или скопировать стартовую.</p>
        <br />
        <button className="btn btn-primary" disabled={ownCount >= MAX_OWN_DECKS || cards.length === 0} onClick={() => startNew()}>
          Новая колода
        </button>
      </section>

      <div className="deck-cards">
        {decks.map((deck) => (
          <section key={deck.id} className="panel">
            <h2>
              {deck.name} {!deck.own && <span className="badge">стартовая</span>}
            </h2>
            {deck.tactic && <p className="muted small">{deck.tactic}</p>}
            <p className="small">
              Участки: {deck.lands.map((land) => LAND_INFO[land].label).join(', ')} | карт:{' '}
              {deck.cards.reduce((sum, item) => sum + item.copies, 0)}
            </p>
            <br />
            <div className="row">
              {deck.own && (
                <button className="btn btn-dark btn-small" onClick={() => setEditing({ id: deck.id, start: toInput(deck, deck.name) })}>
                  Изменить
                </button>
              )}
              <button className="btn btn-ghost btn-small" disabled={ownCount >= MAX_OWN_DECKS} onClick={() => startNew(deck)}>
                Скопировать
              </button>
              {deck.own && (
                <button className="btn btn-ghost btn-small" onClick={() => remove(deck)}>
                  {confirmDelete === deck.id ? 'Точно удалить?' : 'Удалить'}
                </button>
              )}
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}
