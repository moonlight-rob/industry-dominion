import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'

// Страница входа и регистрации.
// Базовая версия: отправка формы, ошибки сервера, переход после входа.
// Доработка по пунктам 18-22 (подсказки, autocomplete, показать пароль) - задача
// из claude-notes/tasks/auth-form.md

type Mode = 'login' | 'register'

export function LoginPage() {
  const { status, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [mode, setMode] = useState<Mode>('login')
  const [loginValue, setLoginValue] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // уже вошёл? тогда нечего тут делать
  if (status === 'authed') {
    return <Navigate to="/" replace />
  }

  // куда вернуть игрока после входа (ProtectedRoute положил это в state)
  const goBackTo = (location.state as { from?: string } | null)?.from ?? '/'

  async function handleSubmit(event: FormEvent) {
    // без этого браузер перезагрузит страницу при отправке формы
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      if (mode === 'login') {
        await login(loginValue.trim(), password)
      } else {
        await register(loginValue.trim(), email.trim(), password)
      }
      navigate(goBackTo, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Что-то пошло не так')
    } finally {
      setBusy(false)
    }
  }

  function switchMode(newMode: Mode) {
    setMode(newMode)
    setError('')
  }

  return (
    <div className="auth-page">
      <h1 className="auth-logo">Industry Dominion</h1>

      <form className="panel auth-box" onSubmit={handleSubmit}>
        <div className="tabs">
          <button
            type="button"
            className={mode === 'login' ? 'tab active' : 'tab'}
            onClick={() => switchMode('login')}
          >
            Вход
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'tab active' : 'tab'}
            onClick={() => switchMode('register')}
          >
            Регистрация
          </button>
        </div>

        <div className="field">
          <label htmlFor="login">{mode === 'login' ? 'Логин или email' : 'Логин'}</label>
          <input id="login" value={loginValue} onChange={(e) => setLoginValue(e.target.value)} required />
        </div>

        {/* поле email нужно только при регистрации */}
        {mode === 'register' && (
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
        )}

        <div className="field">
          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
          {mode === 'login' ? 'Войти' : 'Создать аккаунт'}
        </button>
      </form>
    </div>
  )
}
