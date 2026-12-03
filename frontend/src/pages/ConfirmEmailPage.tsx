import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { confirmEmailRequest } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'

// /confirm-email?token=... ссылка из письма при смене почты
export function ConfirmEmailPage() {
  const { status, setEmail } = useAuth()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [error, setError] = useState(token ? '' : 'В ссылке нет кода подтверждения')
  const [newEmail, setNewEmail] = useState('')

  // ссылка одноразовая, StrictMode шлёт эффект 2 раза
  const alreadySent = useRef(false)

  useEffect(() => {
    if (!token || alreadySent.current) return
    alreadySent.current = true

    confirmEmailRequest(token)
      .then((data) => {
        setNewEmail(data.email)
        setEmail(data.email)
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Не получилось сменить почту')
      })
  }, [token, setEmail])

  const backLink = status === 'authed' ? '/settings' : '/login'

  return (
    <div className="auth-page">
      <h1 className="auth-logo">Industry Dominion</h1>

      <div className="panel auth-box">
        <h2>Смена почты</h2>
        {error && <p className="form-error">{error}</p>}
        {newEmail && <p className="form-ok">Готово, теперь ваша почта: {newEmail}</p>}
        {!error && !newEmail && <p>Проверяем ссылку...</p>}
        {(error || newEmail) && (
          <Link to={backLink} className="btn btn-primary btn-wide">
            {status === 'authed' ? 'В настройки' : 'Ко входу'}
          </Link>
        )}
      </div>
    </div>
  )
}
