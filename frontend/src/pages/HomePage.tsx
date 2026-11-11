import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { friends, matches } from '../mocks/data'

export function HomePage() {
  const { user } = useAuth()

  const lastMatches = matches.slice(0, 2)
  const friendsOnline = friends.filter((f) => f.status !== 'offline').length

  return (
    <main className="page">
      <section className="panel hero">
        <h1>С возвращением, {user?.username}</h1>
        <p className="muted">
          Четыре зоны, две колоды и 25 единиц прочности штаба. Стройте заводы, выводите юнитов и
          обрушьте производство соперника.
        </p>
        <div className="row">
          <Link to="/play" className="btn btn-primary">
            Играть
          </Link>
          <Link to="/profile" className="btn btn-dark">
            Мой профиль
          </Link>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel">
          <h2>Друзья</h2>
          <p>
            Сейчас в сети: <b>{friendsOnline}</b> из {friends.length}
          </p>
          <br />
          <Link to="/friends" className="btn btn-ghost btn-small">
            Открыть список
          </Link>
        </section>

        <section className="panel">
          <h2>Последние бои</h2>
          <div className="list">
            {lastMatches.map((match) => (
              <Link key={match.id} to="/history" className={`list-item ${match.result}`}>
                <span className={match.result === 'win' ? 'win-text' : 'lose-text'}>
                  {match.result === 'win' ? 'Победа' : 'Поражение'}
                </span>
                <span>против {match.opponent}</span>
                <span className="num">
                  {match.eloChange > 0 ? '+' : ''}
                  {match.eloChange} ELO
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
