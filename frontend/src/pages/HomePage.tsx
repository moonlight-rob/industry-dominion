import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { friendsRequest, type Friend } from '../api/friends'
import { myMatchesRequest, type MatchSummary } from '../api/matches'
import { useAuth } from '../context/AuthContext'
import { useOnline } from '../context/OnlineContext'

export function HomePage() {
  const { user } = useAuth()
  const { online, live } = useOnline()
  const [lastMatches, setLastMatches] = useState<MatchSummary[]>([])
  const [friends, setFriends] = useState<Friend[]>([])

  // Главная не должна ломаться, если сервер не ответил, поэтому ошибки просто глотаем.
  useEffect(() => {
    myMatchesRequest()
      .then((matches) => setLastMatches(matches.slice(0, 3)))
      .catch(() => {})
    friendsRequest()
      .then((data) => setFriends(data.friends))
      .catch(() => {})
  }, [])

  const friendsOnline = friends.filter((f) => f.online).length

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
          <Link to="/rules" className="btn btn-dark">
            Правила
          </Link>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel">
          <h2>Сейчас в игре</h2>
          <p>
            Друзей в сети: <b>{friendsOnline}</b> из {friends.length}
          </p>
          <p>
            <span className="online-dot" />
            Всего игроков в сети: <b>{online}</b>, идёт матчей: <b>{live.length}</b>
          </p>
          <br />
          <div className="row">
            <Link to="/friends" className="btn btn-ghost btn-small">
              Друзья
            </Link>
            <Link to="/play" className="btn btn-ghost btn-small">
              Смотреть матчи
            </Link>
          </div>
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
                <span className="num">{match.turns} ход.</span>
              </Link>
            ))}
          </div>
          {lastMatches.length === 0 && <p className="panel-empty">Боёв пока не было</p>}
        </section>
      </div>
    </main>
  )
}
