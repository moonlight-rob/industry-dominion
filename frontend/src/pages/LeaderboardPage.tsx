import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { leaders } from '../mocks/data'

export function LeaderboardPage() {
  const { user } = useAuth()
  const [search, setSearch] = useState('')

  // ищем без учёта регистра: "boss" найдёт "CyberBoss"
  const visible = leaders.filter((leader) => leader.username.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <main className="page">
      <h1 className="page-title">Таблица лидеров</h1>

      <section className="panel">
        <div className="field">
          <label htmlFor="search">Поиск игрока</label>
          <input id="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ник..." />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Место</th>
                <th>Игрок</th>
                <th className="num">ELO</th>
                <th className="num">Победы</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((leader) => (
                <tr key={leader.username} className={leader.username === user?.username ? 'me' : ''}>
                  <td>{leader.place}</td>
                  <td>{leader.username}</td>
                  <td className="num">{leader.elo}</td>
                  <td className="num">{leader.wins}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {visible.length === 0 && <p className="panel-empty">Никого не нашли</p>}
      </section>
    </main>
  )
}
