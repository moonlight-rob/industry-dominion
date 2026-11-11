import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { modeText, type Lobby } from '../../mocks/data'

// Комната лобби на двоих. Пока сервера нет, соперник "приходит" сам через пару секунд.

type Props = {
  lobby: Lobby
  myName: string
  onLeave: () => void
}

export function LobbyRoom({ lobby, myName, onLeave }: Props) {
  const navigate = useNavigate()
  const iAmHost = lobby.host === myName

  // если лобби чужое, хозяин уже сидит внутри
  const [opponent, setOpponent] = useState<string | null>(iAmHost ? null : lobby.host)
  const [opponentReady, setOpponentReady] = useState(!iAmHost)
  const [meReady, setMeReady] = useState(iAmHost)
  // сколько секунд до старта, null значит отсчёт ещё не пошёл
  const [countdown, setCountdown] = useState<number | null>(null)

  // имитация: в наше лобби через 2 секунды заходит гость и жмёт "готов"
  useEffect(() => {
    if (!iAmHost) return
    const joinTimer = setTimeout(() => setOpponent('Guest_452'), 2000)
    const readyTimer = setTimeout(() => setOpponentReady(true), 3500)
    return () => {
      clearTimeout(joinTimer)
      clearTimeout(readyTimer)
    }
  }, [iAmHost])

  // имитация: в чужом лобби хозяин запускает бой, как только мы готовы
  useEffect(() => {
    if (iAmHost || !meReady) return
    const timer = setTimeout(() => setCountdown(3), 1500)
    return () => clearTimeout(timer)
  }, [iAmHost, meReady])

  // отсчёт 3, 2, 1 и переход на игровой стол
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

// Одна ячейка игрока. Если name пустой, значит место свободно.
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
