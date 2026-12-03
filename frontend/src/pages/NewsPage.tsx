import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { modeText, type MatchMode } from '../api/matches'
import { statsRequest, type StatRow, type Stats } from '../api/stats'
import { news } from '../data/news'

// Новости патчей и центр аналитики: общая статистика колод и карт плюс своя.
export function NewsPage() {
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    statsRequest()
      .then(setStats)
      .catch(() => {})
  }, [])

  return (
    <main className="page">
      <h1 className="page-title">Новости и аналитика</h1>

      <div className="grid-2">
        <section className="panel">
          <h2>Новости патчей</h2>
          {news.map((item) => (
            <article key={item.date + item.title} className="news-item">
              <small className="muted">{item.date}</small>
              <h3>{item.title}</h3>
              {item.text.split('\n\n').map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </article>
          ))}
          <Link to="/rules" className="btn btn-ghost btn-small">
            Правила игры
          </Link>
        </section>

        <div className="page-column">
          <section className="panel">
            <h2>Моя статистика</h2>
            {stats && stats.me.matches > 0 ? (
              <>
                <p>
                  Матчей: <b>{stats.me.matches}</b>, в среднем <b>{Math.round(stats.me.avg_duration_sec / 60)} мин</b> на бой
                </p>
                <StatTable title="По режимам" rows={stats.me.modes.map((row) => ({ ...row, name: modeText[row.name as MatchMode] ?? row.name }))} />
                <StatTable title="По колодам" rows={stats.me.decks} />
                <StatTable title="Любимые карты (в скольких боях сыграна)" rows={stats.me.cards} />
              </>
            ) : (
              <p className="muted">Сыграйте пару боёв, и тут появятся цифры.</p>
            )}
          </section>

          <section className="panel">
            <h2>Все игроки</h2>
            {stats ? (
              <>
                <p className="muted small">По последним {stats.global.matches} матчам, обновляется раз в минуту.</p>
                <StatTable title="Колоды" rows={stats.global.decks} />
                <StatTable title="Карты: в скольких боях сыграна и как часто сыгравший побеждал" rows={stats.global.cards.slice(0, 15)} />
              </>
            ) : (
              <p className="muted">Загружаем...</p>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

// Маленькая таблица: название, боёв, % побед.
function StatTable({ title, rows }: { title: string; rows: StatRow[] }) {
  if (rows.length === 0) return null
  return (
    <>
      <p className="label">{title}</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Название</th>
              <th className="num">Боёв</th>
              <th className="num">% побед</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <td>{row.name}</td>
                <td className="num">{row.games}</td>
                <td className="num">{row.winrate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <br />
    </>
  )
}
