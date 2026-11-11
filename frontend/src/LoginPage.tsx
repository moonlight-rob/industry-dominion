import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';
import { ResendEmailButton } from '../components/ResendEmailButton';

type Tab = 'login' | 'register';

type FieldErrors = {
  login?: string;
  email?: string;
  password?: string;
};

// Простая проверка: что-то@что-то.что-то
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Проверка полей до отправки на сервер
function validate(
  tab: Tab,
  loginValue: string,
  email: string,
  password: string,
): FieldErrors {
  const errors: FieldErrors = {};

  if (tab === 'register') {
    if (loginValue.length < 3 || loginValue.length > 32) {
      errors.login = 'Логин должен быть от 3 до 32 символов';
    }
    if (!EMAIL_RE.test(email)) {
      errors.email = 'Введите email в формате name@example.com';
    }
  } else if (loginValue.trim() === '') {
    errors.login = 'Введите логин или email';
  }

  if (password.length < 8 || password.length > 128) {
    errors.password = 'Пароль должен быть от 8 до 128 символов';
  }

  return errors;
}

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Куда вернуть пользователя после входа
  const goBackTo = (location.state as { from?: string } | null)?.from ?? '/';

  const [tab, setTab] = useState<Tab>('login');
  const [loginValue, setLoginValue] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [needsVerify, setNeedsVerify] = useState(false);
  const [sentTo, setSentTo] = useState('');

  const isRegister = tab === 'register';

  // Смена вкладки: пароль очищаем, логин оставляем
  const switchTab = (next: Tab) => {
    if (next === tab) return;
    setTab(next);
    setPassword('');
    setErrors({});
    setFormError('');
    setNeedsVerify(false);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');
    setNeedsVerify(false);

    const found = validate(tab, loginValue, email, password);
    setErrors(found);
    // Есть ошибка в поле: запрос не отправляем
    if (Object.keys(found).length > 0) return;

    setIsLoading(true);
    try {
      if (tab === 'login') {
        await login(loginValue, password);
        navigate(goBackTo, { replace: true });
      } else {
        // Токена нет: сначала нужно подтвердить почту
        const sentEmail = await register(loginValue, email, password);
        setSentTo(sentEmail);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        // 403 при входе: почта ещё не подтверждена
        if (tab === 'login' && err.status === 403) setNeedsVerify(true);
      } else {
        setFormError('Не удалось связаться с сервером');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Экран после регистрации
  if (sentTo) {
    return (
      <div className="auth-page">
        <div className="panel auth-box">
          <h2>Проверьте почту</h2>
          <p>
            Мы отправили письмо на {sentTo}. Перейдите по ссылке из письма,
            чтобы подтвердить адрес.
          </p>
          <ResendEmailButton login={loginValue} />
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="tabs">
        <button
          type="button"
          className={tab === 'login' ? 'tab active' : 'tab'}
          onClick={() => switchTab('login')}
        >
          Вход
        </button>
        <button
          type="button"
          className={isRegister ? 'tab active' : 'tab'}
          onClick={() => switchTab('register')}
        >
          Регистрация
        </button>
      </div>

      <form className="panel auth-box" onSubmit={handleSubmit} noValidate>
        <h2>{isRegister ? 'Регистрация нового аккаунта' : 'Вход в систему'}</h2>

        <div className="field">
          <label htmlFor="auth-login">
            {isRegister ? 'Логин' : 'Логин или email'}
          </label>
          <input
            id="auth-login"
            type="text"
            autoComplete="username"
            value={loginValue}
            onChange={(e) => setLoginValue(e.target.value)}
            // Ограничения длины только при регистрации
            minLength={isRegister ? 3 : undefined}
            maxLength={isRegister ? 32 : undefined}
            aria-invalid={Boolean(errors.login)}
          />
          {errors.login ? (
            <small className="field-error" role="alert">
              {errors.login}
            </small>
          ) : (
            isRegister && <small className="field-hint">От 3 до 32 символов</small>
          )}
        </div>

        {isRegister && (
          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && (
              <small className="field-error" role="alert">
                {errors.email}
              </small>
            )}
          </div>
        )}

        <div className="field">
          <label htmlFor="auth-password">Пароль</label>
          <div className="password-row">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={128}
              aria-invalid={Boolean(errors.password)}
            />
            <button
              type="button"
              className="toggle-password"
              aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? 'Скрыть' : 'Показать'}
            </button>
          </div>
          {errors.password ? (
            <small className="field-error" role="alert">
              {errors.password}
            </small>
          ) : (
            isRegister && <small className="field-hint">От 8 до 128 символов</small>
          )}
        </div>

        <button type="submit" className="btn btn-primary" disabled={isLoading}>
          {isLoading
            ? isRegister
              ? 'Создаём...'
              : 'Входим...'
            : isRegister
              ? 'Создать аккаунт'
              : 'Войти'}
        </button>
      </form>

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      {needsVerify && <ResendEmailButton login={loginValue} />}
    </div>
  );
}
