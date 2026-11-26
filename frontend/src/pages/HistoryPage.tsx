import { useState } from 'react'
import { matches } from '../mocks/data'

export function HistoryPage() {
  // Какой матч сейчас открыт справа.
  const [openId, setOpenId] = useState<string | null>(null)
  const match = matches.find((m) => m.id === openId)

  return (
    <main className="page">
      <h1 className="page-title">История боёв</h1>

      <div className="grid-2">
        <section className="panel">
          <h2>Последние матчи</h2>
          <div className="list">
            {matches.map((m) => (
              <button
                key={m.id}
                className={`list-item ${m.result} ${m.id === openId ? 'active' : ''}`}
                onClick={() => setOpenId(m.id)}
              >
                <span>
                  <span className={m.result === 'win' ? 'win-text' : 'lose-text'}>
                    {m.result === 'win' ? 'Победа' : 'Поражение'}
                  </span>
                  <br />
                  <small className="muted">{m.date}</small>
                </span>
                <span>против {m.opponent}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel">
          {match ? (
            <>
              <h2>Матч {match.id}</h2>
              <div className="stats">
                <div className="stat">
                  <small>Штабы</small>
                  <b>
                    {match.myHp} : {match.opponentHp}
                  </b>
                </div>
                <div className="stat">
                  <small>Ходов</small>
                  <b>{match.turns}</b>
                </div>
                <div className="stat">
                  <small>ELO</small>
                  <b className={match.eloChange > 0 ? 'win-text' : 'lose-text'}>
                    {match.eloChange > 0 ? '+' : ''}
                    {match.eloChange}
                  </b>
                </div>
                <div className="stat">
                  <small>Длительность</small>
                  <b className="stat-small">{match.duration}</b>
                </div>
              </div>
              <br />
              <p>
                Соперник: <b>{match.opponent}</b>
              </p>
              <p>
                Колода: <b>{match.deck}</b>
              </p>
            </>
          ) : (
            <p className="panel-empty">Выберите матч слева, чтобы посмотреть подробности</p>
          )}
        </section>
      </div>
    </main>
  )
}
