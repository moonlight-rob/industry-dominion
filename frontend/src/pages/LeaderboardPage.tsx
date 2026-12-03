import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { leaderboardRequest } from '../api/users'
import { SortHeader } from '../components/SortHeader'
import { useAuth } from '../context/AuthContext'
import { useSort } from '../hooks/useSort'

// Строка таблицы: место и процент побед считаем сами.
type Row = {
  place: number
  username: string
  elo: number
  matches: number
  wins: number
  winRate: number
}

export function LeaderboardPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    leaderboardRequest()
      .then((leaders) => {
        // Сервер уже отдал по убыванию ELO, так что место - это номер в списке.
        setRows(
          leaders.map((leader, index) => ({
            ...leader,
            place: index + 1,
            winRate: leader.matches ? Math.round((leader.wins / leader.matches) * 100) : 0,
          })),
        )
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Не получилось загрузить рейтинг'))
      .finally(() => setLoading(false))
  }, [])

  // Регистр не важен, "zak" найдёт "Zaklepka".
  const found = rows.filter((row) => row.username.toLowerCase().includes(search.trim().toLowerCase()))
  const { sorted, sortKey, direction, sortBy } = useSort<Row>(found, 'place', 'asc')

  // Чтобы не писать одно и то же шесть раз.
  function header(title: string, key: keyof Row, numeric = true) {
    return (
      <SortHeader
        title={title}
        active={sortKey === key}
        direction={direction}
        onClick={() => sortBy(key)}
        numeric={numeric}
      />
    )
  }

  return (
    <main className="page">
      <h1 className="page-title">Таблица лидеров</h1>

      <section className="panel">
        <div className="field">
          <label htmlFor="search">Поиск игрока</label>
          <input id="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ник..." />
        </div>
        <p className="muted small">Матчи и победы - только бои с людьми. Нажмите на заголовок столбца, чтобы отсортировать.</p>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {header('Место', 'place', false)}
                {header('Игрок', 'username', false)}
                {header('ELO', 'elo')}
                {header('Матчей', 'matches')}
                {header('Побед', 'wins')}
                {header('% побед', 'winRate')}
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr key={row.username} className={row.username === user?.username ? 'me' : ''}>
                  <td>{row.place}</td>
                  <td>
                    <Link to={`/profile/${encodeURIComponent(row.username)}`}>{row.username}</Link>
                  </td>
                  <td className="num">{row.elo}</td>
                  <td className="num">{row.matches}</td>
                  <td className="num">{row.wins}</td>
                  <td className="num">{row.winRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {loading && <p className="panel-empty">Загружаем...</p>}
        {error && <p className="form-error">{error}</p>}
        {!loading && !error && sorted.length === 0 && <p className="panel-empty">Никого не нашли</p>}
      </section>
    </main>
  )
}
