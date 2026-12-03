import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { hasLetterAndDigit } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'

// /reset-password?token=...
export function ResetPasswordPage() {
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [password, setPassword] = useState('')
  const [passwordAgain, setPasswordAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (password.length < 8 || password.length > 128) {
      setError('Пароль должен быть от 8 до 128 символов')
      return
    }
    if (!hasLetterAndDigit(password)) {
      setError('Пароль должен содержать хотя бы одну букву и одну цифру')
      return
    }
    if (password !== passwordAgain) {
      setError('Пароли не совпадают')
      return
    }

    setBusy(true)
    try {
      await resetPassword(token, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не получилось сменить пароль')
      setBusy(false)
    }
  }

  // без токена делать нечего
  if (!token) {
    return (
      <div className="auth-page">
        <h1 className="auth-logo">Industry Dominion</h1>
        <div className="panel auth-box">
          <h2>Новый пароль</h2>
          <p className="form-error">В ссылке нет кода. Запросите сброс ещё раз.</p>
          <Link to="/forgot-password" className="btn btn-primary btn-wide">
            Сбросить пароль
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <h1 className="auth-logo">Industry Dominion</h1>

      <form className="panel auth-box" onSubmit={handleSubmit}>
        <h2>Новый пароль</h2>

        <div className="field">
          <label htmlFor="new-password">Новый пароль</label>
          <input
            id="new-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="new-password-again">Повторите пароль</label>
          <input
            id="new-password-again"
            type="password"
            value={passwordAgain}
            onChange={(e) => setPasswordAgain(e.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
          {busy ? 'Сохраняем...' : 'Сохранить пароль'}
        </button>

        <Link to="/forgot-password" className="auth-link">
          Запросить новую ссылку
        </Link>
      </form>
    </div>
  )
}
