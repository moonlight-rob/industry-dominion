import { useState } from 'react'
import { lobbies, modeText, type Lobby } from '../../mocks/data'

// Список открытых лобби с фильтром. Клик по строке выбирает лобби,
// кнопка внизу заходит в выбранное.

type Filter = 'all' | 'rank' | 'casual'

export function LobbyBrowser({ onJoin }: { onJoin: (lobby: Lobby) => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const visible = lobbies.filter((lobby) => filter === 'all' || lobby.mode === filter)
  const selected = lobbies.find((lobby) => lobby.id === selectedId)
  // в полное лобби зайти нельзя, игра только один на один
  const canJoin = selected !== undefined && selected.players < 2

  return (
    <section className="panel">
      <h2>Открытые лобби</h2>

      <div className="field">
        <label htmlFor="mode-filter">Режим</label>
        <select id="mode-filter" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          <option value="all">Все</option>
          <option value="rank">Рейтинговый</option>
          <option value="casual">Обычный</option>
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Название</th>
              <th>Создатель</th>
              <th>Режим</th>
              <th className="num">Игроки</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((lobby) => (
              <tr
                key={lobby.id}
                className={lobby.id === selectedId ? 'clickable selected' : 'clickable'}
                onClick={() => setSelectedId(lobby.id)}
              >
                <td>{lobby.name}</td>
                <td>{lobby.host}</td>
                <td>{modeText[lobby.mode]}</td>
                <td className="num">{lobby.players}/2</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visible.length === 0 && <p className="panel-empty">Лобби с таким режимом пока нет</p>}

      <br />
      <button className="btn btn-primary btn-wide" disabled={!canJoin} onClick={() => selected && onJoin(selected)}>
        {selected && selected.players >= 2 ? 'Лобби заполнено' : 'Войти в выбранное лобби'}
      </button>
    </section>
  )
}
