import { useState, type FormEvent } from 'react'

export type NewLobby = {
  name: string
  private: boolean
  spectators: boolean
  turnSeconds: number
}

type Props = {
  hostName: string
  onCreate: (lobby: NewLobby) => void
  onCancel: () => void
}

// Время на ход можно выбрать только в своём лобби. В рейтинге всегда 60 секунд.
const TURN_CHOICES = [30, 60, 90, 120]

export function CreateLobbyForm({ hostName, onCreate, onCancel }: Props) {
  const [name, setName] = useState(`Лобби ${hostName}`)
  const [isPrivate, setIsPrivate] = useState(false)
  const [spectators, setSpectators] = useState(true)
  const [turnSeconds, setTurnSeconds] = useState(60)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onCreate({ name: name.trim() || `Лобби ${hostName}`, private: isPrivate, spectators, turnSeconds })
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="lobby-name">Название</label>
        <input id="lobby-name" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="lobby-timer">Время на ход</label>
        <select id="lobby-timer" value={turnSeconds} onChange={(e) => setTurnSeconds(Number(e.target.value))}>
          {TURN_CHOICES.map((seconds) => (
            <option key={seconds} value={seconds}>
              {seconds} секунд
            </option>
          ))}
        </select>
      </div>

      <label className="checkbox">
        <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
        Приватное (не видно в списке, вход по коду или приглашению)
      </label>
      <label className="checkbox">
        <input type="checkbox" checked={spectators} onChange={(e) => setSpectators(e.target.checked)} />
        Разрешить зрителей
      </label>
      <p className="muted small">Бои из лобби обычные, на рейтинг не влияют.</p>
      <br />

      <div className="row">
        <button type="submit" className="btn btn-primary">
          Создать
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </form>
  )
}
