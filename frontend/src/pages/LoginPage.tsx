import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { ResendEmailButton } from '../components/ResendEmailButton'
import { useAuth } from '../context/AuthContext'

// Страница входа и регистрации.
// Поля проверяем ещё до отправки, ошибки показываем под каждым полем.

type Mode = 'login' | 'register'

// ошибки по полям: если поле в порядке, его тут нет
type FieldErrors = {
  login?: string
  email?: string
  password?: string
  passwordAgain?: string
}

// простая проверка: что-то@что-то.что-то
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// проверяем поля так же, как это делает сервер
function validate(
  mode: Mode,
  loginValue: string,
  email: string,
  password: string,
  passwordAgain: string,
): FieldErrors {
  const errors: FieldErrors = {}

  if (mode === 'register') {
    if (loginValue.length < 3 || loginValue.length > 32) {
      errors.login = 'Логин должен быть от 3 до 32 символов'
    }
    if (!EMAIL_PATTERN.test(email)) {
      errors.email = 'Введите email в формате name@example.com'
    }
    if (password !== passwordAgain) {
      errors.passwordAgain = 'Пароли не совпадают'
    }
  } else if (loginValue === '') {
    errors.login = 'Введите логин или email'
  }

  if (password.length < 8 || password.length > 128) {
    errors.password = 'Пароль должен быть от 8 до 128 символов'
  }

  return errors
}

// текст на главной кнопке: во время запроса показываем, что идёт работа
function submitText(mode: Mode, busy: boolean) {
  if (mode === 'login') {
    return busy ? 'Входим...' : 'Войти'
  }
  return busy ? 'Создаём...' : 'Создать аккаунт'
}

// маленький компонент: ошибка под полем или серая подсказка, если ошибки нет
function FieldNote({ error, hint }: { error?: string; hint?: string }) {
  if (error) {
    return (
      <small className="field-error" role="alert">
        {error}
      </small>
    )
  }
  if (hint) {
    return <small className="field-hint">{hint}</small>
  }
  return null
}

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
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  // ошибка от сервера, например "Неверный логин или пароль"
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
  const isRegister = mode === 'register'

  async function handleSubmit(event: FormEvent) {
    // без этого браузер перезагрузит страницу при отправке формы
    event.preventDefault()
    setError('')
    setNeedsVerify(false)

    // сначала проверяем сами: если что-то не так, на сервер не идём
    const cleanLogin = loginValue.trim()
    const found = validate(mode, cleanLogin, email.trim(), password, passwordAgain)
    setFieldErrors(found)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    try {
      if (mode === 'login') {
        await login(cleanLogin, password)
        navigate(goBackTo, { replace: true })
      } else {
        // войти пока нельзя, показываем экран "проверьте почту"
        setSentTo(await register(cleanLogin, email.trim(), password))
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

  // смена вкладки: пароль очищаем, логин оставляем
  function switchMode(newMode: Mode) {
    setMode(newMode)
    setPassword('')
    setPasswordAgain('')
    setFieldErrors({})
    setError('')
    setNeedsVerify(false)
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

      {/* noValidate - проверку делаем сами, чтобы показать ошибки под полями */}
      <form className="panel auth-box" onSubmit={handleSubmit} noValidate>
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
            className={isRegister ? 'tab active' : 'tab'}
            onClick={() => switchMode('register')}
          >
            Регистрация
          </button>
        </div>

        <div className="field">
          <label htmlFor="login">{isRegister ? 'Логин' : 'Логин или email'}</label>
          <input
            id="login"
            autoComplete="username"
            value={loginValue}
            onChange={(e) => setLoginValue(e.target.value)}
            aria-invalid={Boolean(fieldErrors.login)}
          />
          <FieldNote error={fieldErrors.login} hint={isRegister ? 'От 3 до 32 символов' : ''} />
        </div>

        {/* поле email нужно только при регистрации */}
        {isRegister && (
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
            />
            <FieldNote error={fieldErrors.email} />
          </div>
        )}

        <div className="field">
          <label htmlFor="password">Пароль</label>
          <div className="password-row">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
            />
            {/* type="button", иначе клик по кнопке отправит форму */}
            <button
              type="button"
              className="toggle-password"
              aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? 'Скрыть' : 'Показать'}
            </button>
          </div>
          <FieldNote error={fieldErrors.password} hint={isRegister ? 'От 8 до 128 символов' : ''} />
        </div>

        {isRegister && (
          <div className="field">
            <label htmlFor="password-again">Повторите пароль</label>
            <input
              id="password-again"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={passwordAgain}
              onChange={(e) => setPasswordAgain(e.target.value)}
              aria-invalid={Boolean(fieldErrors.passwordAgain)}
            />
            <FieldNote error={fieldErrors.passwordAgain} />
          </div>
        )}

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="btn btn-primary btn-wide" disabled={busy}>
          {submitText(mode, busy)}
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
