import { useState } from 'react'
import { CreateLobbyForm } from '../components/play/CreateLobbyForm'
import { LobbyBrowser } from '../components/play/LobbyBrowser'
import { LobbyRoom } from '../components/play/LobbyRoom'
import { QuickMatchQueue } from '../components/play/QuickMatchQueue'
import { useAuth } from '../context/AuthContext'
import type { Lobby } from '../mocks/data'

// Страница "Играть" показывает одно из четырёх состояний.
// Какое именно - хранится в view.
type View = 'menu' | 'queue' | 'create' | 'lobby'

export function PlayPage() {
  const { user } = useAuth()
  const [view, setView] = useState<View>('menu')
  // лобби, в котором мы сейчас сидим
  const [lobby, setLobby] = useState<Lobby | null>(null)

  function enterLobby(newLobby: Lobby) {
    setLobby(newLobby)
    setView('lobby')
  }

  function leaveLobby() {
    setLobby(null)
    setView('menu')
  }

  if (view === 'queue') {
    return (
      <main className="page">
        <QuickMatchQueue onCancel={() => setView('menu')} />
      </main>
    )
  }

  if (view === 'lobby' && lobby) {
    return (
      <main className="page">
        <LobbyRoom lobby={lobby} myName={user?.username ?? 'Вы'} onLeave={leaveLobby} />
      </main>
    )
  }

  return (
    <main className="page">
      <h1 className="page-title">Играть</h1>

      <div className="grid-2">
        <section className="panel">
          <h2>Быстрая игра</h2>
          <p className="muted">Подберём соперника с похожим рейтингом.</p>
          <br />
          <button className="btn btn-primary btn-wide" onClick={() => setView('queue')}>
            Найти соперника
          </button>
          <br />
          <br />
          <h2>Своё лобби</h2>
          {view === 'create' ? (
            <CreateLobbyForm
              hostName={user?.username ?? 'Вы'}
              onCreate={enterLobby}
              onCancel={() => setView('menu')}
            />
          ) : (
            <button className="btn btn-dark btn-wide" onClick={() => setView('create')}>
              Создать лобби
            </button>
          )}
        </section>

        <LobbyBrowser onJoin={enterLobby} />
      </div>
    </main>
  )
}
