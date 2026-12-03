import { useEffect, useState } from 'react'
import { MAX_HP } from '../../game/cardInfo'
import type { Side } from '../../game/types'

// приборы. где стоят - в game.css (hp-me, deck-opponent...)

export function HpBar({ hp, side }: { hp: number; side: Side }) {
  // не меньше 0
  const percent = Math.max(0, (hp / MAX_HP) * 100)
  const low = hp <= 5
  return (
    <div className={`hp-bar hp-${side}${low ? ' hp-low' : ''}`} aria-label={`Прочность штаба ${hp} из ${MAX_HP}`}>
      <div className="hp-fill" style={{ width: `${percent}%` }} />
      <span className="hp-text">
        {Math.max(0, hp)} / {MAX_HP}
      </span>
    </div>
  )
}

export function ActionLamps({ actions, side }: { actions: number; side: Side }) {
  return (
    <div className={`lamps lamps-${side}`} aria-label={`Действий осталось: ${actions}`}>
      {[0, 1].map((index) => (
        <span key={index} className={index < actions ? 'lamp lamp-on' : 'lamp'} />
      ))}
    </div>
  )
}

type TimerProps = {
  seconds: number
  running: boolean
  myTurn: boolean
}

// время считает сервер, тут только показываем. key у стола = новый таймер на каждый ход
export function TurnTimer({ seconds, running, myTurn }: TimerProps) {
  const [left, setLeft] = useState(seconds)

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(timer)
  }, [running])

  const classes = ['timer']
  if (!myTurn) classes.push('timer-enemy')
  if (left < 10) classes.push('timer-hurry')
  return (
    <div className={classes.join(' ')} title="Время на ход">
      {String(left).padStart(2, '0')}
    </div>
  )
}

type DeckProps = {
  side: Side
  count: number
  // взять карту за 1 действие
  canDraw?: boolean
  onDraw?: () => void
  // зрителю цена добора не нужна
  showPrice?: boolean
  // рубашка из магазина
  back: string
}

// колода + счётчик
export function DeckPile({ side, count, canDraw, onDraw, showPrice = true, back }: DeckProps) {
  const title = side === 'me' ? 'Взять карту за 1 действие' : 'Колода соперника'
  return (
    <button
      type="button"
      className={`deck deck-${side} back-${back}${canDraw ? ' deck-available' : ''}${count === 0 ? ' deck-empty' : ''}`}
      onClick={onDraw}
      disabled={!canDraw}
      title={title}
      aria-label={`${title}, карт в колоде: ${count}`}
    >
      <span className="deck-count">{count}</span>
      {/* цена добора на виду, не только в подсказке */}
      {side === 'me' && showPrice && <span className="deck-price">Взять: 1 действие</span>}
    </button>
  )
}
