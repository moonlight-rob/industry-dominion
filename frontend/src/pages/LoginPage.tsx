import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { ResendEmailButton } from '../components/ResendEmailButton'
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
  // второй раз пароль - только при регистрации, чтобы не ошибиться в нём
  const [passwordAgain, setPasswordAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // почта, на которую ушло письмо после регистрации (пусто - ещё не регистрировались)
  const [sentTo, setSentTo] = useState('')
  // вход не пустили, потому что почта не подтверждена
  const [needsVerify, setNeedsVerify] = useState(false)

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
    setNeedsVerify(false)

    // пароли не совпали - даже не идём на сервер
    if (mode === 'register' && password !== passwordAgain) {
      setError('Пароли не совпадают')
      return
    }

    setBusy(true)

    try {
      if (mode === 'login') {
        await login(loginValue.trim(), password)
        navigate(goBackTo, { replace: true })
      } else {
        // войти пока нельзя, показываем экран "проверьте почту"
        setSentTo(await register(loginValue.trim(), email.trim(), password))
        setPassword('')
        setPasswordAgain('')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Что-то пошло не так')
      // 403 - пароль верный, но почта не подтверждена
      if (err instanceof ApiError && err.status === 403) {
        setNeedsVerify(true)
      }
    } finally {
      setBusy(false)
    }
  }

  function switchMode(newMode: Mode) {
    setMode(newMode)
    setError('')
    setNeedsVerify(false)
    setPasswordAgain('')
  }

  // после регистрации вместо формы показываем, что делать дальше
  if (sentTo) {
    return (
      <div className="auth-page">
        <h1 className="auth-logo">Industry Dominion</h1>

        <div className="panel auth-box">
          <h2>Проверьте почту</h2>
          <p className="auth-text">
            Мы отправили письмо на <b>{sentTo}</b>. Перейдите по ссылке из письма, чтобы
            подтвердить почту и войти. Ссылка действует 24 часа.
          </p>
          <ResendEmailButton login={sentTo} />
          <button
            type="button"
            className="btn btn-dark btn-wide auth-back"
            onClick={() => {
              setSentTo('')
              switchMode('login')
            }}
          >
            Назад ко входу
          </button>
        </div>
      </div>
    )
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

        {mode === 'register' && (
          <div className="field">
            <label htmlFor="password-again">Повторите пароль</label>
            <input
              id="password-again"
              type="password"
              value={passwordAgain}
              onChange={(e) => setPasswordAgain(e.target.value)}
              required
            />
          </div>
        )}

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
          {mode === 'login' ? 'Войти' : 'Создать аккаунт'}
        </button>

        {needsVerify && <ResendEmailButton login={loginValue.trim()} />}

        {mode === 'login' && (
          <Link to="/forgot-password" className="auth-link">
            Забыли пароль?
          </Link>
        )}
      </form>
    </div>
  )
}
