import { useState } from 'react'
import { acceptFriend, removeFriend, sendFriendRequest } from '../api/friends'
import { ApiError } from '../api/client'
import type { FriendStatus } from '../api/users'

type Props = {
  username: string
  status: FriendStatus
  onChange: () => void
}

// Кнопки дружбы на чужом профиле. Что показать - зависит от того, кто мы друг другу.
export function FriendButton({ username, status, onChange }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(request: (name: string) => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await request(username)
      onChange()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не получилось')
    }
    setBusy(false)
  }

  if (status === 'me') return null

  return (
    <div>
      <div className="row">
        {status === 'none' && (
          <button className="btn btn-primary" disabled={busy} onClick={() => run(sendFriendRequest)}>
            Добавить в друзья
          </button>
        )}
        {status === 'outgoing' && (
          <>
            <span className="muted">Заявка отправлена</span>
            <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => run(removeFriend)}>
              Отозвать
            </button>
          </>
        )}
        {status === 'incoming' && (
          <>
            <button className="btn btn-primary" disabled={busy} onClick={() => run(acceptFriend)}>
              Принять заявку
            </button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => run(removeFriend)}>
              Отклонить
            </button>
          </>
        )}
        {status === 'friends' && (
          <>
            <span className="badge ready">В друзьях</span>
            <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => run(removeFriend)}>
              Удалить из друзей
            </button>
          </>
        )}
      </div>
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
