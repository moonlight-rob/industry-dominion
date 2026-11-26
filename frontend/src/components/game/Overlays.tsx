import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EMOTES } from '../../game/cards'
import type { CardInstance, GameState, Side } from '../../game/types'
import { CardView } from './CardView'

// всё поверх стола

export function CoinFlip({ firstPlayer, firstName }: { firstPlayer: Side; firstName: string }) {
  return (
    <div className="overlay">
      <div className="coin-box">
        {/* останавливается на первом игроке */}
        <div className={`coin coin-land-${firstPlayer}`}>
          <span className="coin-face coin-me" />
          <span className="coin-face coin-opponent" />
        </div>
        <p className="coin-text">Первым ходит: {firstName}</p>
      </div>
    </div>
  )
}

type GameOverProps = {
  game: GameState
  onRematch: () => void
}

export function GameOverModal({ game, onRematch }: GameOverProps) {
  const won = game.winner === 'me'
  return (
    <div className="overlay">
      <div className="panel game-over">
        <h2 className={won ? 'win' : 'lose'}>{won ? 'Победа' : 'Поражение'}</h2>
        <p>
          Штабы: {game.players.me.name} {Math.max(0, game.players.me.hp)} - {game.players.opponent.name}{' '}
          {Math.max(0, game.players.opponent.hp)}
        </p>
        <p className="muted">Ходов сыграно: {game.turnNumber}</p>
        <div className="row game-over-buttons">
          <button className="btn btn-primary" onClick={onRematch}>
            Реванш
          </button>
          <Link className="btn btn-dark" to="/play">
            В лобби
          </Link>
          <Link className="btn btn-ghost" to="/history">
            История
          </Link>
        </div>
      </div>
    </div>
  )
}

type DiscardProps = {
  title: string
  cards: CardInstance[]
  onClose: () => void
}

// сброс по правилам открытый, чужой тоже можно смотреть
export function DiscardViewer({ title, cards, onClose }: DiscardProps) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel discard-viewer" onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        {cards.length === 0 ? (
          <p className="muted">Пока пусто</p>
        ) : (
          <div className="discard-list">
            {cards.map((instance) => (
              <CardView key={instance.instanceId} instance={instance} size="full" />
            ))}
          </div>
        )}
        <button className="btn btn-dark" onClick={onClose}>
          Закрыть
        </button>
      </div>
    </div>
  )
}

type MenuProps = {
  finished: boolean
  onSurrender: () => void
  onLeave: () => void
}

// меню матча. "Сдаться" - со второго клика
export function MatchMenu({ finished, onSurrender, onLeave }: MenuProps) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState<'surrender' | 'leave' | null>(null)

  function close() {
    setOpen(false)
    setConfirming(null)
  }

  function surrender() {
    if (confirming !== 'surrender') {
      setConfirming('surrender')
      return
    }
    onSurrender()
    close()
  }

  // выход посреди матча = поражение
  function leave() {
    if (!finished && confirming !== 'leave') {
      setConfirming('leave')
      return
    }
    onLeave()
  }

  return (
    <div className="match-menu">
      <button className="icon-btn menu-btn" aria-label="Меню матча" onClick={() => (open ? close() : setOpen(true))}>
        <span className="burger-lines" />
      </button>
      {open && (
        <div className="match-menu-list">
          <button onClick={surrender} disabled={finished}>
            {confirming === 'surrender' ? 'Точно сдаться?' : 'Сдаться'}
          </button>
          <button onClick={leave}>{confirming === 'leave' ? 'Выйти? Будет поражение' : 'Выйти в лобби'}</button>
          <button onClick={close}>Вернуться к игре</button>
        </div>
      )}
    </div>
  )
}

export function EmotePanel({ onSend }: { onSend: (emote: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="emotes">
      <button className="icon-btn emote-btn" aria-label="Эмоции" onClick={() => setOpen(!open)}>
        ...
      </button>
      {open && (
        <div className="emote-list">
          {EMOTES.map((emote) => (
            <button
              key={emote}
              onClick={() => {
                onSend(emote)
                setOpen(false)
              }}
            >
              {emote}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

type LogProps = {
  lines: string[]
  open: boolean
  onToggle: () => void
}

// лог, новые сверху
export function GameLog({ lines, open, onToggle }: LogProps) {
  return (
    <div className={open ? 'log-drawer log-open' : 'log-drawer'}>
      <button className="log-tab" onClick={onToggle} aria-expanded={open}>
        Лог
      </button>
      <ol className="game-log" aria-label="Лог матча">
        {[...lines].reverse().map((line, index) => (
          <li key={lines.length - index}>{line}</li>
        ))}
      </ol>
    </div>
  )
}

type PileProps = {
  side: 'me' | 'opponent'
  cards: CardInstance[]
  onOpen: () => void
}

// сброс: сверху последняя, клик - весь
export function DiscardPile({ side, cards, onOpen }: PileProps) {
  const top = cards[cards.length - 1]
  const title = side === 'me' ? 'Мой сброс' : 'Сброс соперника'
  return (
    <button className={`discard discard-${side}`} onClick={onOpen} aria-label={`${title}: ${cards.length}`}>
      {top ? <CardView instance={top} size="mini" /> : <span className="discard-empty">сброс</span>}
      <span className="discard-count">{cards.length}</span>
    </button>
  )
}
