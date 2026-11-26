import { useEffect, useState } from 'react'

// Поиск соперника. По-честному тут пока только таймер тикает.

export function QuickMatchQueue({ onCancel }: { onCancel: () => void }) {
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    // Уходим со страницы - глушим таймер, а то будет тикать вечно.
    return () => clearInterval(timer)
  }, [])

  return (
    <section className="panel queue">
      <h2>Поиск соперника</h2>
      <p className="queue-timer">{formatTime(seconds)}</p>
      <p className="muted">Ищем игрока с похожим рейтингом...</p>
      <br />
      <button className="btn btn-ghost" onClick={onCancel}>
        Отменить поиск
      </button>
    </section>
  )
}

// Было 75 секунд, станет "1:15".
function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}
