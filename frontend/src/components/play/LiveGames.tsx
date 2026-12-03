import { Link } from 'react-router-dom'
import type { LiveGame } from '../../context/OnlineContext'

// Кто сейчас играет. Любой матч можно открыть и посмотреть.
export function LiveGames({ games, online }: { games: LiveGame[]; online: number }) {
  return (
    <section className="panel">
      <h2>Сейчас в игре</h2>
      <p>
        <span className="online-dot" />
        Игроков в сети: <b>{online}</b> | Идёт матчей: <b>{games.length}</b>
      </p>
      <br />
      <div className="list">
        {games.map((game) => (
          <Link key={game.id} to={`/watch/${game.id}`} className="list-item">
            <span>
              <b>{game.players[0]}</b> против <b>{game.players[1]}</b>
            </span>
            <small>
              {game.mode === 'rank' ? 'рейтинг' : 'обычный'}, ход {game.turn} | смотреть
            </small>
          </Link>
        ))}
      </div>
      {games.length === 0 && <p className="muted small">Пока никто не играет. Начните первым!</p>}
    </section>
  )
}
