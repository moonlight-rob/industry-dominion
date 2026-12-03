import { useState } from 'react'
import type { LobbyInfo } from '../../context/OnlineContext'
import { useSort } from '../../hooks/useSort'
import { SortHeader } from '../SortHeader'

type Props = {
  lobbies: LobbyInfo[]
  onJoin: (code: string) => void
}

export function LobbyBrowser({ lobbies, onJoin }: Props) {
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [code, setCode] = useState('')

  // Для сортировки число игроков нужно всегда, а не "может быть".
  const rows = lobbies.map((lobby) => ({ ...lobby, players: lobby.players ?? 1 }))
  const { sorted, sortKey, direction, sortBy } = useSort(rows, 'name', 'asc')
  const selected = rows.find((lobby) => lobby.code === selectedCode)
  // Игра один на один, так что в полное лобби не пускаем.
  const canJoin = selected !== undefined && selected.players < 2

  function header(title: string, key: keyof (typeof rows)[number], numeric = false) {
    return (
      <SortHeader title={title} active={sortKey === key} direction={direction} onClick={() => sortBy(key)} numeric={numeric} />
    )
  }

  return (
    <section className="panel">
      <h2>Открытые лобби</h2>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {header('Название', 'name')}
              {header('Создатель', 'host')}
              {header('Ход, сек', 'turnSeconds', true)}
              {header('Игроки', 'players', true)}
            </tr>
          </thead>
          <tbody>
            {sorted.map((lobby) => (
              <tr
                key={lobby.code}
                className={lobby.code === selectedCode ? 'clickable selected' : 'clickable'}
                onClick={() => setSelectedCode(lobby.code)}
              >
                <td>{lobby.name}</td>
                <td>{lobby.host}</td>
                <td className="num">{lobby.turnSeconds}</td>
                <td className="num">{lobby.players}/2</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {lobbies.length === 0 && <p className="panel-empty">Открытых лобби сейчас нет. Создайте своё!</p>}

      <br />
      <button className="btn btn-primary btn-wide" disabled={!canJoin} onClick={() => selected && onJoin(selected.code)}>
        {selected && selected.players >= 2 ? 'Лобби заполнено' : 'Войти в выбранное лобби'}
      </button>

      <br />
      <br />
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault()
          if (code.trim()) onJoin(code.trim())
        }}
      >
        <div className="field grow">
          <label htmlFor="lobby-code">Код приватного лобби</label>
          <input id="lobby-code" value={code} inputMode="numeric" maxLength={5} onChange={(e) => setCode(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-dark">
          Войти по коду
        </button>
      </form>
    </section>
  )
}
