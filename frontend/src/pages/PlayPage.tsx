import { useState } from 'react'
import { CreateLobbyForm, type NewLobby } from '../components/play/CreateLobbyForm'
import { DeckPicker } from '../components/play/DeckPicker'
import { LiveGames } from '../components/play/LiveGames'
import { LobbyBrowser } from '../components/play/LobbyBrowser'
import { LobbyRoom } from '../components/play/LobbyRoom'
import { QuickMatchQueue } from '../components/play/QuickMatchQueue'
import { useAuth } from '../context/AuthContext'
import { useOnline } from '../context/OnlineContext'
import { useLocalStorage } from '../hooks/useLocalStorage'

export function PlayPage() {
  const { user } = useAuth()
  const { connected, online, lobbies, live, queue, lobby, send } = useOnline()
  const [deck, setDeck] = useLocalStorage('dominion_deck', 'steam')
  const [creating, setCreating] = useState(false)
  const myName = user?.username ?? ''

  function createLobby(newLobby: NewLobby) {
    send('lobby.create', { ...newLobby, deck })
    setCreating(false)
  }

  // Ищем соперника - кроме таймера ничего не показываем.
  if (queue.status === 'searching' && queue.mode && queue.since) {
    return (
      <main className="page">
        <QuickMatchQueue
          mode={queue.mode}
          since={queue.since}
          onCancel={() => send('queue.leave')}
          onBot={() => send('bot.start', { deck })}
        />
      </main>
    )
  }

  if (lobby) {
    return (
      <main className="page">
        <LobbyRoom
          lobby={lobby}
          myName={myName}
          onReady={(ready) => send('lobby.ready', { ready })}
          onStart={() => send('lobby.start')}
          onInvite={(username) => send('lobby.invite', { username })}
          onLeave={() => send('lobby.leave')}
        />
      </main>
    )
  }

  return (
    <main className="page">
      <h1 className="page-title">Играть</h1>
      {!connected && <p className="form-error">Подключаемся к серверу...</p>}

      <DeckPicker value={deck} onChange={setDeck} />

      <div className="grid-2">
        <section className="panel">
          {/* Рейтинг - только кнопка старта, соперника подбирает сервер. */}
          <h2>Рейтинговый бой</h2>
          <p className="muted">Соперник с похожим рейтингом, 60 секунд на ход. Победа поднимает ELO.</p>
          <br />
          <button className="btn btn-primary btn-wide" disabled={!connected} onClick={() => send('queue.join', { mode: 'rank', deck })}>
            Найти соперника
          </button>
          <br />
          <br />
          <h2>Обычный бой</h2>
          <div className="row">
            <button className="btn btn-dark" disabled={!connected} onClick={() => send('queue.join', { mode: 'casual', deck })}>
              Случайный соперник
            </button>
            <button className="btn btn-dark" disabled={!connected} onClick={() => send('bot.start', { deck })}>
              Бой с ботом
            </button>
          </div>
          <br />
          <h2>Своё лобби</h2>
          {creating ? (
            <CreateLobbyForm hostName={myName} onCreate={createLobby} onCancel={() => setCreating(false)} />
          ) : (
            <button className="btn btn-dark btn-wide" disabled={!connected} onClick={() => setCreating(true)}>
              Создать лобби
            </button>
          )}
        </section>

        <div className="page-column">
          <LobbyBrowser lobbies={lobbies} onJoin={(code) => send('lobby.join', { code, deck })} />
          <LiveGames games={live} online={online} />
        </div>
      </div>
    </main>
  )
}
