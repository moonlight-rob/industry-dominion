import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { GameTable } from '../components/game/GameTable'
import { useOnline } from '../context/OnlineContext'
import { useLocalStorage } from '../hooks/useLocalStorage'

// стол 1280x963, на широком экране фон тянется по бокам, потом scale под окно
const CORE_WIDTH = 1280
const MAX_WIDTH = 2560
const STAGE_HEIGHT = 963

// /game - свой матч, /watch/:id - смотрим чужой
export function GamePage({ watch = false }: { watch?: boolean }) {
  const { gameId, game, send, emote, emotes, gameError, forgetGame, connected } = useOnline()
  const { id: watchId } = useParams()
  const navigate = useNavigate()
  const [deck] = useLocalStorage('dominion_deck', 'steam')
  const boxRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [stageWidth, setStageWidth] = useState(CORE_WIDTH)

  // зритель: подписываемся на матч, уходим - отписываемся
  useEffect(() => {
    if (!watch || !watchId || !connected) return
    send('watch', { gameId: watchId })
    return () => send('unwatch')
  }, [watch, watchId, connected, send])

  // ширина сцены, потом масштаб
  useEffect(() => {
    function fit() {
      const box = boxRef.current
      if (!box || box.clientHeight === 0) return
      // ширина сцены при высоте во всё окно
      const widthAtFullHeight = box.clientWidth / (box.clientHeight / STAGE_HEIGHT)
      const width = Math.min(MAX_WIDTH, Math.max(CORE_WIDTH, widthAtFullHeight))
      setStageWidth(width)
      setScale(Math.min(box.clientWidth / width, box.clientHeight / STAGE_HEIGHT))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  // свой матч: нет матча - в лобби
  if (!watch && !gameId) return <Navigate to="/play" replace />

  const wanted = watch ? watchId : gameId
  const ready = game !== null && game.gameId === wanted

  function leave() {
    if (!watch && game && game.phase !== 'finished') send('game.action', { action: 'surrender' })
    if (!watch) forgetGame()
    navigate('/play')
  }

  const rematch = !watch && game?.mode === 'bot' ? () => send('bot.start', { deck }) : null

  return (
    <main className="game-page">
      {/* на телефоне не играем, заглушка */}
      <section className="panel panel-empty game-mobile-stub">
        <h2>Откройте игру на компьютере</h2>
        <p>Игровой стол рассчитан на широкий экран. Остальные разделы сайта работают и с телефона.</p>
        <br />
        <Link to="/play" className="btn btn-primary">
          Вернуться в лобби
        </Link>
      </section>

      <div className="game-stage-box" ref={boxRef}>
        {ready ? (
          <div className="game-stage" style={{ width: stageWidth, height: STAGE_HEIGHT, transform: `scale(${scale})` }}>
            <GameTable
              game={game}
              onAction={(action, data) => send('game.action', { action, ...data })}
              onEmote={(text) => send('game.emote', { text })}
              emotes={emotes}
              emote={emote}
              serverError={gameError}
              onLeave={leave}
              onRematch={rematch}
            />
          </div>
        ) : (
          <p className="loading">{connected ? 'Загружаем матч...' : 'Подключаемся к серверу...'}</p>
        )}
      </div>
    </main>
  )
}
