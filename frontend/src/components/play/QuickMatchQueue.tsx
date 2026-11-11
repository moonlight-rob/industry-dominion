import { useEffect, useState } from 'react'

// Экран поиска соперника. Пока это имитация: просто тикает таймер.

export function QuickMatchQueue({ onCancel }: { onCancel: () => void }) {
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    // каждую секунду прибавляем по одной
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    // когда уходим со страницы, таймер надо остановить, иначе он будет тикать вечно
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

// 75 секунд превращаем в "1:15"
function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}
