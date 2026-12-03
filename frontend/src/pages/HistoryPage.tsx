import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { matchRequest, modeText, myMatchesRequest, type MatchDetails, type MatchSummary } from '../api/matches'
import { SortHeader } from '../components/SortHeader'
import { useSort } from '../hooks/useSort'

// 400 секунд превращаем в "6 мин 40 сек".
function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes} мин ${seconds} сек`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function HistoryPage() {
  const [matches, setMatches] = useState<MatchSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // Какой матч открыт внизу, с подробностями.
  const [details, setDetails] = useState<MatchDetails | null>(null)

  useEffect(() => {
    myMatchesRequest()
      .then(setMatches)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Не получилось загрузить историю'))
      .finally(() => setLoading(false))
  }, [])

  const { sorted, sortKey, direction, sortBy } = useSort<MatchSummary>(matches, 'date')

  function header(title: string, key: keyof MatchSummary, numeric = false) {
    return (
      <SortHeader title={title} active={sortKey === key} direction={direction} onClick={() => sortBy(key)} numeric={numeric} />
    )
  }

  function open(id: number) {
    matchRequest(id)
      .then(setDetails)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Не получилось открыть матч'))
  }

  return (
    <main className="page">
      <h1 className="page-title">История боёв</h1>

      <section className="panel">
        <h2>Мои матчи</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {header('Дата', 'date')}
                {header('Итог', 'result')}
                {header('Соперник', 'opponent')}
                {header('Режим', 'mode')}
                {header('Ходов', 'turns', true)}
                {header('Время', 'duration_sec', true)}
                {header('ELO', 'elo_change', true)}
              </tr>
            </thead>
            <tbody>
              {sorted.map((m) => (
                <tr
                  key={m.id}
                  className={m.id === details?.id ? 'clickable selected' : 'clickable'}
                  onClick={() => open(m.id)}
                >
                  <td>{formatDate(m.date)}</td>
                  <td className={m.result === 'win' ? 'win-text' : 'lose-text'}>{m.result === 'win' ? 'Победа' : 'Поражение'}</td>
                  <td>{m.opponent}</td>
                  <td>{modeText[m.mode]}</td>
                  <td className="num">{m.turns}</td>
                  <td className="num">{formatDuration(m.duration_sec)}</td>
                  <td className="num">{m.mode === 'rank' ? `${m.elo_change > 0 ? '+' : ''}${m.elo_change}` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading && <p className="panel-empty">Загружаем...</p>}
        {error && <p className="form-error">{error}</p>}
        {!loading && !error && matches.length === 0 && (
          <p className="panel-empty">
            Боёв пока не было. <Link to="/play">Сыграйте первый!</Link>
          </p>
        )}
      </section>

      {details ? (
        <MatchView match={details} />
      ) : (
        matches.length > 0 && <p className="panel-empty">Нажмите на матч, чтобы посмотреть, как шёл бой</p>
      )}
    </main>
  )
}

// Подробности одного матча: итог и весь лог по ходам.
function MatchView({ match }: { match: MatchDetails }) {
  return (
    <section className="panel">
      <h2>
        Матч #{match.id}: <span className={match.result === 'win' ? 'win-text' : 'lose-text'}>{match.result === 'win' ? 'победа' : 'поражение'}</span>
      </h2>
      <div className="stats">
        <div className="stat">
          <small>Штабы (я : соперник)</small>
          <b>
            {match.my_hp} : {match.opponent_hp}
          </b>
        </div>
        <div className="stat">
          <small>Ходов</small>
          <b>{match.turns}</b>
        </div>
        <div className="stat">
          <small>Длительность</small>
          <b className="stat-small">{formatDuration(match.duration_sec)}</b>
        </div>
        <div className="stat">
          <small>Колода</small>
          <b className="stat-small">{match.deck}</b>
        </div>
      </div>
      <br />
      <p>
        Соперник: <b>{match.opponent}</b> ({modeText[match.mode]}) | {formatDate(match.date)}
      </p>
      <br />
      <p className="label">Ход боя</p>
      <ol className="match-log">
        {match.log.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ol>
    </section>
  )
}
