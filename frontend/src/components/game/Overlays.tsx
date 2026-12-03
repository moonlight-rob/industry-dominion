import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CardInstance, GameView, Side } from '../../game/types'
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
  game: GameView
  // реванш только с ботом
  onRematch: (() => void) | null
  onLeave: () => void
}

export function GameOverModal({ game, onRematch, onLeave }: GameOverProps) {
  const won = game.winner === 'me'
  let title = won ? 'Победа' : 'Поражение'
  if (game.spectator) title = `Победил ${game.players[game.winner ?? 'me'].name}`
  if (game.totalWin && won) title = 'Тотальный демонтаж!'
  return (
    <div className="overlay">
      <div className="panel game-over">
        <h2 className={won || game.spectator ? 'win' : 'lose'}>{title}</h2>
        <p>
          Штабы: {game.players.me.name} {Math.max(0, game.players.me.hp)} - {game.players.opponent.name}{' '}
          {Math.max(0, game.players.opponent.hp)}
        </p>
        <p className="muted">Ходов сыграно: {game.turnNumber}</p>
        {/* в рейтинге показываем, сколько ELO получили или потеряли */}
        {game.mode === 'rank' && game.eloChange !== null && (
          <p className={game.eloChange > 0 ? 'win-text' : 'lose-text'}>
            ELO: {game.eloChange > 0 ? '+' : ''}
            {game.eloChange}
          </p>
        )}
        {game.coinsEarned !== null && game.coinsEarned > 0 && <p>Монеты: +{game.coinsEarned}</p>}
        <div className="row game-over-buttons">
          {onRematch && (
            <button className="btn btn-primary" onClick={onRematch}>
              Реванш
            </button>
          )}
          <button className="btn btn-dark" onClick={onLeave}>
            В лобби
          </button>
          {!game.spectator && (
            <Link className="btn btn-ghost" to="/history">
              История
            </Link>
          )}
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
  // зритель может только уйти
  spectator: boolean
  onSurrender: () => void
  onLeave: () => void
}

// меню матча. "Сдаться" - со второго клика
export function MatchMenu({ finished, spectator, onSurrender, onLeave }: MenuProps) {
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
    if (!finished && !spectator && confirming !== 'leave') {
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
          {!spectator && (
            <button onClick={surrender} disabled={finished}>
              {confirming === 'surrender' ? 'Точно сдаться?' : 'Сдаться'}
            </button>
          )}
          <button onClick={leave}>{confirming === 'leave' ? 'Выйти? Будет поражение' : 'Выйти в лобби'}</button>
          <button onClick={close}>Вернуться к игре</button>
        </div>
      )}
    </div>
  )
}

export function EmotePanel({ emotes, onSend }: { emotes: string[]; onSend: (emote: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="emotes">
      <button className="icon-btn emote-btn" aria-label="Эмоции" onClick={() => setOpen(!open)}>
        ...
      </button>
      {open && (
        <div className="emote-list">
          {emotes.map((emote) => (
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

// кто-то отключился: ждём до минуты, потом техническое поражение
export function ReconnectOverlay({ paused }: { paused: { who: Side; secondsLeft: number } }) {
  const [left, setLeft] = useState(paused.secondsLeft)

  useEffect(() => {
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(timer)
  }, [])

  // плашка, а не окно: стол и меню остаются доступны
  return (
    <div className="reconnect-banner" role="status">
      <b>{paused.who === 'opponent' ? 'Соперник отключился.' : 'Переподключаемся...'}</b> Ждём ещё {left} сек, потом
      техническое поражение.
    </div>
  )
}
