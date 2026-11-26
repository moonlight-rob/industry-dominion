import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { forgotPasswordRequest } from '../api/auth'
import { ApiError } from '../api/client'

export function ForgotPasswordPage() {
  const [login, setLogin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      await forgotPasswordRequest(login.trim())
      setSent(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Что-то пошло не так')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <h1 className="auth-logo">Industry Dominion</h1>

      <form className="panel auth-box" onSubmit={handleSubmit}>
        <h2>Сброс пароля</h2>

        {sent ? (
          // "если" - сервер не палит, есть ли аккаунт
          <p className="auth-text">
            Если такой аккаунт есть, мы отправили на его почту ссылку для нового пароля.
            Ссылка действует 1 час. Проверьте и папку "Спам".
          </p>
        ) : (
          <>
            <div className="field">
              <label htmlFor="forgot-login">Логин или email</label>
              <input
                id="forgot-login"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            {error && <p className="form-error">{error}</p>}

            <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
              {busy ? 'Отправляем...' : 'Отправить ссылку'}
            </button>
          </>
        )}

        <Link to="/login" className="auth-link">
          Назад ко входу
        </Link>
      </form>
    </div>
  )
}
