import { useState } from 'react'
import type { DeckInput } from '../../api/decks'
import { LAND_INFO, TYPE_LABEL } from '../../game/cardInfo'
import { CardArtImage } from '../CardArtImage'
import type { CardInfo, CardLandType, LandType } from '../../game/types'

// Те же правила, что на сервере (правила, раздел 3).
const MIN_CARDS = 40
const MAX_COPIES = 4
const LAND_TYPES: LandType[] = ['coal', 'steel', 'oil', 'power', 'chem']

type Props = {
  cards: CardInfo[]
  start: DeckInput
  busy: boolean
  error: string
  onSave: (deck: DeckInput) => void
  onCancel: () => void
}

export function DeckEditor({ cards, start, busy, error, onSave, onCancel }: Props) {
  const [name, setName] = useState(start.name)
  const [lands, setLands] = useState<LandType[]>(start.lands)
  const [copies, setCopies] = useState<Record<string, number>>(start.cards)
  const [filter, setFilter] = useState<CardLandType | 'all'>('all')

  const total = Object.values(copies).reduce((sum, n) => sum + n, 0)

  // Сколько участков каждого типа выбрано. Карте ценой 2 нужно 2 своих участка.
  function landsOf(type: CardLandType) {
    return type === 'any' ? 4 : lands.filter((land) => land === type).length
  }

  function change(cardId: string, delta: number) {
    const next = Math.min(MAX_COPIES, Math.max(0, (copies[cardId] ?? 0) + delta))
    const updated = { ...copies }
    if (next === 0) delete updated[cardId]
    else updated[cardId] = next
    setCopies(updated)
  }

  function setLand(index: number, land: LandType) {
    const updated = [...lands]
    updated[index] = land
    setLands(updated)
  }

  // Карты в колоде, которые с такими участками не сыграть.
  const unplayable = cards.filter((card) => copies[card.id] && card.cost > landsOf(card.landType))

  let problem = ''
  if (!name.trim()) problem = 'Введите название'
  else if (total < MIN_CARDS) problem = `Нужно минимум ${MIN_CARDS} карт, сейчас ${total}`

  const visible = cards.filter((card) => filter === 'all' || card.landType === filter)

  return (
    <section className="panel">
      <h2>Редактор колоды</h2>

      <div className="field">
        <label htmlFor="deck-name">Название</label>
        <input id="deck-name" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
      </div>

      <p className="label">Участки по зонам</p>
      <div className="deck-lands">
        {lands.map((land, index) => (
          <select key={index} value={land} onChange={(e) => setLand(index, e.target.value as LandType)} aria-label={`Участок зоны ${index + 1}`}>
            {LAND_TYPES.map((type) => (
              <option key={type} value={type}>
                {index + 1}: {LAND_INFO[type].label}
              </option>
            ))}
          </select>
        ))}
      </div>
      <p className="muted small">Карте ценой 2 нужно 2 участка её типа. Универсальным подходит любой участок.</p>

      <p className={total >= MIN_CARDS ? 'deck-total ok' : 'deck-total'}>
        Карт в колоде: <b>{total}</b> (минимум {MIN_CARDS}, каждой не больше {MAX_COPIES})
      </p>
      {unplayable.length > 0 && (
        <p className="form-error">
          С такими участками не сыграть: {unplayable.map((card) => card.name).join(', ')}
        </p>
      )}

      <div className="field">
        <label htmlFor="deck-filter">Показать карты</label>
        <select id="deck-filter" value={filter} onChange={(e) => setFilter(e.target.value as CardLandType | 'all')}>
          <option value="all">Все</option>
          {(Object.keys(LAND_INFO) as CardLandType[]).map((type) => (
            <option key={type} value={type}>
              {LAND_INFO[type].label}
            </option>
          ))}
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Карта</th>
              <th>Тип</th>
              <th className="num">Цена</th>
              <th className="num">Атк / Защ</th>
              <th className="num">В колоде</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((card) => (
              <tr key={card.id} title={card.text}>
                <td>
                  <div className="deck-card">
                    <CardArtImage className="deck-card-art" cardId={card.id} />
                    <div>
                      <b>{card.name}</b>
                      <br />
                      <small className="muted">{card.text}</small>
                    </div>
                  </div>
                </td>
                <td>
                  {TYPE_LABEL[card.type]}
                  <br />
                  <small>{LAND_INFO[card.landType].label}</small>
                </td>
                <td className="num">{card.cost}</td>
                <td className="num">{card.type === 'unit' ? `${card.attack} / ${card.defense}` : '-'}</td>
                <td className="num">
                  <div className="copies">
                    <button type="button" className="key-btn" onClick={() => change(card.id, -1)} aria-label={`Убрать ${card.name}`}>
                      -
                    </button>
                    <span>{copies[card.id] ?? 0}</span>
                    <button
                      type="button"
                      className="key-btn"
                      onClick={() => change(card.id, 1)}
                      disabled={(copies[card.id] ?? 0) >= MAX_COPIES}
                      aria-label={`Добавить ${card.name}`}
                    >
                      +
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <br />
      {(problem || error) && <p className="form-error">{error || problem}</p>}
      <div className="row">
        <button
          className="btn btn-primary"
          disabled={busy || problem !== ''}
          onClick={() => onSave({ name: name.trim(), lands, cards: copies })}
        >
          {busy ? 'Сохраняем...' : 'Сохранить колоду'}
        </button>
        <button className="btn btn-ghost" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </section>
  )
}
