import { useState, type FormEvent } from 'react'
import type { GameMode, Lobby } from '../../mocks/data'

type Props = {
  hostName: string
  onCreate: (lobby: Lobby) => void
  onCancel: () => void
}

export function CreateLobbyForm({ hostName, onCreate, onCancel }: Props) {
  const [name, setName] = useState(`Лобби ${hostName}`)
  const [mode, setMode] = useState<GameMode>('casual')
  const [isPrivate, setIsPrivate] = useState(false)
  const [spectators, setSpectators] = useState(true)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onCreate({
      // пятизначный код комнаты, по нему друг сможет зайти в приватное лобби
      id: String(Math.floor(10000 + Math.random() * 90000)),
      name: name.trim() || `Лобби ${hostName}`,
      host: hostName,
      players: 1,
      mode,
      spectators,
    })
    // isPrivate пока ни на что не влияет, сервер лобби ещё не готов
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="lobby-name">Название</label>
        <input id="lobby-name" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="lobby-mode">Режим</label>
        <select id="lobby-mode" value={mode} onChange={(e) => setMode(e.target.value as GameMode)}>
          <option value="casual">Обычный</option>
          <option value="rank">Рейтинговый</option>
        </select>
      </div>

      <label className="checkbox">
        <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
        Приватное (вход только по коду)
      </label>
      <label className="checkbox">
        <input type="checkbox" checked={spectators} onChange={(e) => setSpectators(e.target.checked)} />
        Разрешить зрителей
      </label>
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
