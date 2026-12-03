import { useEffect, useState } from 'react'
import { friendsRequest, type Friend } from '../../api/friends'
import type { LobbyInfo } from '../../context/OnlineContext'

type Props = {
  lobby: LobbyInfo
  myName: string
  onReady: (ready: boolean) => void
  onStart: () => void
  onInvite: (username: string) => void
  onLeave: () => void
}

// Комната на двоих. Хозяин зовёт друзей и запускает бой, гость жмёт "Готов".
export function LobbyRoom({ lobby, myName, onReady, onStart, onInvite, onLeave }: Props) {
  const iAmHost = lobby.host === myName
  const [friends, setFriends] = useState<Friend[]>([])

  // Хозяину показываем друзей в сети, чтобы позвать.
  useEffect(() => {
    if (!iAmHost) return
    friendsRequest()
      .then((data) => setFriends(data.friends.filter((f) => f.online)))
      .catch(() => {})
  }, [iAmHost])

  const canStart = iAmHost && lobby.guest !== null && lobby.guestReady

  return (
    <section className="panel">
      <div className="row lobby-head">
        <h2>
          {lobby.name} <span className="muted">#{lobby.code}</span>
        </h2>
        <button className="btn btn-ghost btn-small" onClick={onLeave}>
          Покинуть
        </button>
      </div>

      <p className="muted">
        {lobby.private ? 'Приватное' : 'Открытое'} | Ход: {lobby.turnSeconds} сек | Зрители: {lobby.spectators ? 'разрешены' : 'нет'}
      </p>
      {lobby.private && <p className="muted small">Друг может войти по коду {lobby.code} или по приглашению.</p>}
      <br />

      <div className="slots">
        <PlayerSlot name={lobby.host} ready host />
        <PlayerSlot name={lobby.guest} ready={lobby.guestReady} />
      </div>

      {iAmHost ? (
        <button className="btn btn-primary btn-wide" disabled={!canStart} onClick={onStart}>
          {canStart ? 'Начать бой' : 'Ждём готовности соперника'}
        </button>
      ) : (
        <button className="btn btn-primary btn-wide" onClick={() => onReady(!lobby.guestReady)}>
          {lobby.guestReady ? 'Не готов' : 'Готов'}
        </button>
      )}

      {iAmHost && !lobby.guest && (
        <>
          <br />
          <br />
          <p className="label">Позвать друга</p>
          {friends.length === 0 && <p className="muted small">Сейчас никого из друзей нет в сети.</p>}
          {friends.map((friend) => (
            <div key={friend.username} className="request">
              <span>
                <span className="online-dot" />
                {friend.username}
              </span>
              <button className="btn btn-dark btn-small" onClick={() => onInvite(friend.username)}>
                Позвать
              </button>
            </div>
          ))}
        </>
      )}
    </section>
  )
}

// Место игрока. Пустой name - место свободно.
function PlayerSlot({ name, ready, host = false }: { name: string | null; ready: boolean; host?: boolean }) {
  if (!name) {
    return <div className="slot muted">Ждём второго игрока...</div>
  }

  return (
    <div className="slot filled">
      <b>{name}</b> {host && <span className="badge">хозяин</span>}
      <div>
        <span className={ready ? 'badge ready' : 'badge'}>{ready ? 'Готов' : 'Не готов'}</span>
      </div>
    </div>
  )
}
