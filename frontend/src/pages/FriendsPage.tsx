import { useState, type FormEvent } from 'react'
import { friends as startFriends, statusText, type Friend } from '../mocks/data'

export function FriendsPage() {
  const [friends, setFriends] = useState<Friend[]>(startFriends)
  // Кому отправили заявку, а он ещё не принял.
  const [requests, setRequests] = useState<string[]>([])
  const [newName, setNewName] = useState('')
  const [error, setError] = useState('')
  const [openName, setOpenName] = useState<string | null>(null)

  const opened = friends.find((f) => f.username === openName)

  function handleAdd(event: FormEvent) {
    event.preventDefault()
    const name = newName.trim()
    const alreadyThere = friends.some((f) => f.username === name) || requests.includes(name)

    if (name.length < 3) {
      setError('Ник не короче 3 символов')
    } else if (alreadyThere) {
      setError('Этот игрок уже в списке')
    } else {
      setRequests([...requests, name])
      setNewName('')
      setError('')
    }
  }

  function removeFriend(name: string) {
    setFriends(friends.filter((f) => f.username !== name))
    setOpenName(null)
  }

  return (
    <main className="page">
      <h1 className="page-title">Друзья</h1>

      <div className="grid-2">
        <section className="panel">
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

          {requests.length > 0 && (
            <>
              <p className="label">Ждут ответа</p>
              {requests.map((name) => (
                <p key={name}>{name}</p>
              ))}
              <br />
            </>
          )}

          <h2>Список</h2>
          <div className="list">
            {friends.map((friend) => {
              let className = 'list-item'
              if (friend.status !== 'offline') className += ' online'
              if (friend.username === openName) className += ' active'
              return (
                <button key={friend.username} className={className} onClick={() => setOpenName(friend.username)}>
                  <b>{friend.username}</b>
                  <small>{statusText[friend.status]}</small>
                </button>
              )
            })}
          </div>
          {friends.length === 0 && <p className="panel-empty">Пока никого. Добавьте первого друга!</p>}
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
                  <b className="stat-small">{statusText[opened.status]}</b>
                </div>
              </div>
              <br />
              <div className="row">
                <button className="btn btn-primary" disabled={opened.status !== 'online'}>
                  Позвать в бой
                </button>
                <button className="btn btn-ghost" onClick={() => removeFriend(opened.username)}>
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
