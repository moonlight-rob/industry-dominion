import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { acceptFriend, friendsRequest, removeFriend, sendFriendRequest, type FriendsData } from '../api/friends'
import { useOnline } from '../context/OnlineContext'
import { useLocalStorage } from '../hooks/useLocalStorage'

const EVERY_MS = 30_000

export function FriendsPage() {
  const [data, setData] = useState<FriendsData>({ friends: [], incoming: [], outgoing: [] })
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [openName, setOpenName] = useState<string | null>(null)
  const { send, connected } = useOnline()
  const [deck] = useLocalStorage('dominion_deck', 'steam')
  const navigate = useNavigate()

  const load = useCallback(() => {
    friendsRequest()
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Не получилось загрузить друзей'))
      .finally(() => setLoading(false))
  }, [])

  // Список сам обновляется раз в 30 секунд: новые заявки, кто зашёл в сеть.
  useEffect(() => {
    load()
    const timer = setInterval(load, EVERY_MS)
    return () => clearInterval(timer)
  }, [load])

  // Любое действие с другом: отправляем, потом заново грузим список.
  async function act(request: (name: string) => Promise<unknown>, name: string, okText: string) {
    setError('')
    setMessage('')
    try {
      await request(name)
      setMessage(okText)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не получилось')
    }
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault()
    const name = newName.trim()
    if (name.length < 3) {
      setError('Ник не короче 3 символов')
      return
    }
    await act(sendFriendRequest, name, `Заявка для ${name} отправлена`)
    setNewName('')
  }

  const opened = data.friends.find((f) => f.username === openName)

  return (
    <main className="page">
      <h1 className="page-title">Друзья</h1>

      <div className="grid-2">
        <section className="panel">
          {/* Входящие заявки наверху, чтобы сразу было видно. */}
          {data.incoming.length > 0 && (
            <div className="requests-box">
              <h2>Новые заявки ({data.incoming.length})</h2>
              {data.incoming.map((name) => (
                <div key={name} className="request">
                  <Link to={`/profile/${encodeURIComponent(name)}`}>
                    <b>{name}</b>
                  </Link>
                  <div className="row">
                    <button className="btn btn-primary btn-small" onClick={() => act(acceptFriend, name, `${name} теперь ваш друг`)}>
                      Принять
                    </button>
                    <button className="btn btn-ghost btn-small" onClick={() => act(removeFriend, name, 'Заявка отклонена')}>
                      Отклонить
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <h2>Добавить друга</h2>
          <form className="row" onSubmit={handleAdd}>
            <div className="field grow">
              <label htmlFor="friend-name">Ник игрока</label>
              <input id="friend-name" value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary">
              Отправить заявку
            </button>
          </form>
          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-ok">{message}</p>}

          {data.outgoing.length > 0 && (
            <>
              <br />
              <p className="label">Ждут ответа</p>
              {data.outgoing.map((name) => (
                <div key={name} className="request">
                  <span>{name}</span>
                  <button className="btn btn-ghost btn-small" onClick={() => act(removeFriend, name, 'Заявка отозвана')}>
                    Отозвать
                  </button>
                </div>
              ))}
              <br />
            </>
          )}

          <h2>Список</h2>
          <div className="list">
            {data.friends.map((friend) => {
              let className = 'list-item'
              if (friend.online) className += ' online'
              if (friend.username === openName) className += ' active'
              return (
                <button key={friend.username} className={className} onClick={() => setOpenName(friend.username)}>
                  <b>{friend.username}</b>
                  <small>{friend.online ? 'В сети' : 'Не в сети'}</small>
                </button>
              )
            })}
          </div>
          {loading && <p className="panel-empty">Загружаем...</p>}
          {!loading && data.friends.length === 0 && <p className="panel-empty">Пока никого. Добавьте первого друга!</p>}
        </section>

        <section className="panel">
          {opened ? (
            <>
              <h2>{opened.username}</h2>
              <div className="stats">
                <div className="stat">
                  <small>ELO</small>
                  <b>{opened.elo}</b>
                </div>
                <div className="stat">
                  <small>Статус</small>
                  <b className="stat-small">{opened.online ? 'В сети' : 'Не в сети'}</b>
                </div>
              </div>
              <br />
              <div className="row">
                <Link to={`/profile/${encodeURIComponent(opened.username)}`} className="btn btn-dark">
                  Профиль
                </Link>
                {/* Создаём закрытое лобби и сразу зовём туда друга. */}
                <button
                  className="btn btn-primary"
                  disabled={!opened.online || !connected}
                  title={opened.online ? '' : 'Друг не в сети'}
                  onClick={() => {
                    send('invite.quick', { username: opened.username, deck })
                    navigate('/play')
                  }}
                >
                  Позвать в бой
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    act(removeFriend, opened.username, `${opened.username} удалён из друзей`)
                    setOpenName(null)
                  }}
                >
                  Удалить из друзей
                </button>
              </div>
            </>
          ) : (
            <p className="panel-empty">Выберите друга, чтобы посмотреть его профиль</p>
          )}
        </section>
      </div>
    </main>
  )
}
