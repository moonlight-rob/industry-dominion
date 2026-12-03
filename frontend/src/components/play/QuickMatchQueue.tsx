import { useEffect, useState } from 'react'

const OFFER_BOT_AFTER = 10

type Props = {
  mode: 'casual' | 'rank'
  since: number
  onCancel: () => void
  onBot: () => void
}

// Поиск соперника. Сервер сам подбирает пару по рейтингу, мы только ждём.
export function QuickMatchQueue({ mode, since, onCancel, onBot }: Props) {
  const [seconds, setSeconds] = useState(() => Math.floor((Date.now() - since) / 1000))

  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - since) / 1000)), 1000)
    // Уходим со страницы - глушим таймер, а то будет тикать вечно.
    return () => clearInterval(timer)
  }, [since])

  return (
    <section className="panel queue">
      <h2>Поиск соперника: {mode === 'rank' ? 'рейтинговый бой' : 'обычный бой'}</h2>
      <p className="queue-timer">{formatTime(seconds)}</p>
      <p className="muted">
        {mode === 'rank' ? 'Ищем игрока с похожим рейтингом. Чем дольше ждём, тем шире разброс.' : 'Ищем любого свободного игрока.'}
      </p>
      <br />
      <div className="row">
        <button className="btn btn-ghost" onClick={onCancel}>
          Отменить поиск
        </button>
        {/* Долго никого нет - предлагаем бота. */}
        {seconds >= OFFER_BOT_AFTER && (
          <button className="btn btn-primary" onClick={onBot}>
            Сыграть пока с ботом
          </button>
        )}
      </div>
    </section>
  )
}

// Было 75 секунд, станет "1:15".
function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}
