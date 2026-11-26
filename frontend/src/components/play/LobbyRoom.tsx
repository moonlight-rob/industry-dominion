import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { modeText, type Lobby } from '../../mocks/data'

// Комната на двоих. Сервера пока нет, поэтому соперник "приходит" сам.

type Props = {
  lobby: Lobby
  myName: string
  onLeave: () => void
}

export function LobbyRoom({ lobby, myName, onLeave }: Props) {
  const navigate = useNavigate()
  const iAmHost = lobby.host === myName

  // В чужом лобби хозяин уже сидит.
  const [opponent, setOpponent] = useState<string | null>(iAmHost ? null : lobby.host)
  const [opponentReady, setOpponentReady] = useState(!iAmHost)
  const [meReady, setMeReady] = useState(iAmHost)
  // Секунды до старта. null - отсчёт ещё не начался.
  const [countdown, setCountdown] = useState<number | null>(null)

  // Понарошку: через 2 секунды заходит гость и сразу жмёт "готов".
  useEffect(() => {
    if (!iAmHost) return
    const joinTimer = setTimeout(() => setOpponent('guest_452'), 2000)
    const readyTimer = setTimeout(() => setOpponentReady(true), 3500)
    return () => {
      clearTimeout(joinTimer)
      clearTimeout(readyTimer)
    }
  }, [iAmHost])

  // Тоже понарошку: хозяин стартует, как только мы готовы.
  useEffect(() => {
    if (iAmHost || !meReady) return
    const timer = setTimeout(() => setCountdown(3), 1500)
    return () => clearTimeout(timer)
  }, [iAmHost, meReady])

  // 3, 2, 1 и на стол.
  useEffect(() => {
    if (countdown === null) return
    if (countdown === 0) {
      navigate('/game')
      return
    }
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdown, navigate])

  const canStart = iAmHost && opponent !== null && opponentReady && countdown === null

  return (
    <section className="panel">
      <div className="row lobby-head">
        <h2>
          {lobby.name} <span className="muted">#{lobby.id}</span>
        </h2>
        <button className="btn btn-ghost btn-small" onClick={onLeave} disabled={countdown !== null}>
          Покинуть
        </button>
      </div>

      <p className="muted">
        Режим: {modeText[lobby.mode]} | Зрители: {lobby.spectators ? 'разрешены' : 'нет'}
      </p>
      <br />

      <div className="slots">
        <PlayerSlot name={iAmHost ? myName : lobby.host} ready={iAmHost ? meReady : opponentReady} host />
        <PlayerSlot name={iAmHost ? opponent : myName} ready={iAmHost ? opponentReady : meReady} />
      </div>

      {countdown !== null ? (
        <p className="countdown">Бой начнётся через {countdown}...</p>
      ) : iAmHost ? (
        <button className="btn btn-primary btn-wide" disabled={!canStart} onClick={() => setCountdown(3)}>
          {canStart ? 'Начать бой' : 'Ждём готовности соперника'}
        </button>
      ) : (
        <button className="btn btn-primary btn-wide" onClick={() => setMeReady(!meReady)}>
          {meReady ? 'Не готов' : 'Готов'}
        </button>
      )}
    </section>
  )
}

// Место игрока. Пустой name - место свободно.
function PlayerSlot({ name, ready, host = false }: { name: string | null; ready: boolean; host?: boolean }) {
  if (!name) {
    return <div className="slot muted">Ждём второго игрока...</div>
  }

  return (
    <div className="slot filled">
      <b>{name}</b> {host && <span className="badge">хозяин</span>}
      <div>
        <span className={ready ? 'badge ready' : 'badge'}>{ready ? 'Готов' : 'Не готов'}</span>
      </div>
    </div>
  )
}
