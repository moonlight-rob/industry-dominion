import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'

// Сюда ведёт ссылка из письма: /verify?token=...
// Отдаём токен серверу, и если всё хорошо, игрок сразу оказывается на главной.
export function VerifyEmailPage() {
  const { verifyEmail } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [error, setError] = useState(token ? '' : 'В ссылке нет кода подтверждения')

  // в режиме разработки React запускает эффект дважды, а ссылка одноразовая.
  // Запоминаем, что запрос уже ушёл, чтобы второй раз его не слать.
  const alreadySent = useRef(false)

  useEffect(() => {
    if (!token || alreadySent.current) return
    alreadySent.current = true

    verifyEmail(token)
      .then(() => navigate('/', { replace: true }))
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Не получилось подтвердить почту')
      })
  }, [token, verifyEmail, navigate])

  return (
    <div className="auth-page">
      <h1 className="auth-logo">Industry Dominion</h1>

      <div className="panel auth-box">
        <h2>Подтверждение почты</h2>
        {error ? (
          <>
            <p className="form-error">{error}</p>
            <p className="auth-text">
              Войдите с логином и паролем, там можно запросить новое письмо.
            </p>
            <Link to="/login" className="btn btn-primary btn-wide">
              Ко входу
            </Link>
          </>
        ) : (
          <p>Проверяем ссылку...</p>
        )}
      </div>
    </div>
  )
}
