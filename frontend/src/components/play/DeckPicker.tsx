import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { decksRequest, type Deck } from '../../api/decks'
import { LAND_INFO } from '../../game/cardInfo'
import { CardArtImage } from '../CardArtImage'

type Props = {
  value: string
  onChange: (deckId: string) => void
}

// Стартовые колоды (у каждой своя тактика, состав открыт всем) и свои из редактора.
export function DeckPicker({ value, onChange }: Props) {
  const [decks, setDecks] = useState<Deck[]>([])
  const [showList, setShowList] = useState(false)

  useEffect(() => {
    decksRequest()
      .then(setDecks)
      .catch(() => {})
  }, [])

  const selected = decks.find((deck) => deck.id === value)

  return (
    <section className="panel">
      <h2>Колода</h2>
      <div className="deck-choice">
        {decks.map((deck) => (
          <button
            key={deck.id}
            type="button"
            className={deck.id === value ? 'deck-option active' : 'deck-option'}
            onClick={() => onChange(deck.id)}
            aria-pressed={deck.id === value}
          >
            <b>
              {deck.name} {deck.own && <span className="badge">своя</span>}
            </b>
            {deck.tactic && <small className="muted">{deck.tactic}</small>}
            <br />
            <small>Участки: {deck.lands.map((land) => LAND_INFO[land].label).join(', ')}</small>
          </button>
        ))}
      </div>
      <br />
      <Link to="/decks" className="btn btn-ghost btn-small">
        Собрать свою колоду
      </Link>{' '}
      {selected && (
        <>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowList(!showList)}>
            {showList ? 'Скрыть состав' : 'Показать состав'}
          </button>
          {showList && (
            <ul className="deck-list">
              {selected.cards.map((item) => (
                <li key={item.card.id} title={item.card.text}>
                  <CardArtImage cardId={item.card.id} />
                  <span>
                    {item.copies} x {item.card.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
