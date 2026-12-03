import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useOnline } from '../context/OnlineContext'
import { useLocalStorage } from '../hooks/useLocalStorage'

// Всё, что всплывает поверх любой страницы: приглашения, сообщения, "вернуться в матч".
export function OnlineOverlays() {
  const { invites, notice, clearNotice, gameId, game, send, dismissInvite } = useOnline()
  const [deck] = useLocalStorage('dominion_deck', 'steam')
  const navigate = useNavigate()
  const location = useLocation()

  // Сообщение висит 4 секунды и само пропадает.
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(clearNotice, 4000)
    return () => clearTimeout(timer)
  }, [notice, clearNotice])

  const invite = invites[0]
  const matchRunning = gameId !== null && game?.gameId === gameId && game.phase !== 'finished'

  function accept() {
    send('lobby.join', { code: invite.code, deck })
    dismissInvite(invite.code)
    navigate('/play')
  }

  function decline() {
    send('invite.decline', { code: invite.code })
    dismissInvite(invite.code)
  }

  return (
    <>
      {matchRunning && location.pathname !== '/game' && (
        <div className="back-to-match">
          У вас идёт матч. <Link to="/game">Вернуться к столу</Link>
        </div>
      )}

      {notice && (
        <div className="toast" role="status" onClick={clearNotice}>
          {notice}
        </div>
      )}

      {/* Приглашение в бой. Пока не ответили, окно не пропадает. */}
      {invite && (
        <div className="overlay">
          <div className="panel invite-box" role="dialog" aria-label="Приглашение в бой">
            <h2>Приглашение в бой</h2>
            <p>
              <b>{invite.from}</b> зовёт вас в лобби "{invite.lobbyName}".
            </p>
            <br />
            <div className="row">
              <button className="btn btn-primary" onClick={accept}>
                Принять
              </button>
              <button className="btn btn-ghost" onClick={decline}>
                Отклонить
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
