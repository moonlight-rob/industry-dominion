import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  loginRequest,
  meRequest,
  registerRequest,
  resetPasswordRequest,
  verifyEmailRequest,
  type AuthResponse,
} from '../api/auth'
import { ApiError, clearToken, getToken, saveToken } from '../api/client'

// Контекст - это "общая коробка", из которой любая страница может достать,
// кто сейчас вошёл, и функции входа и выхода. Без него пришлось бы
// передавать пользователя через props по всем компонентам.

type User = {
  username: string
  email?: string
}

// checking - ещё спрашиваем у сервера, guest - не вошёл, authed - вошёл
type Status = 'checking' | 'guest' | 'authed'

type AuthValue = {
  user: User | null
  status: Status
  login: (login: string, password: string) => Promise<void>
  // возвращает почту, на которую ушло письмо
  register: (username: string, email: string, password: string) => Promise<string>
  verifyEmail: (token: string) => Promise<void>
  resetPassword: (token: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<Status>(getToken() ? 'checking' : 'guest')

  // при открытии сайта проверяем, живой ли сохранённый токен
  useEffect(() => {
    if (!getToken()) return

    meRequest()
      .then((me) => {
        // меняем старый токен на новый: ещё 7 дней не придётся входить
        saveToken(me.token)
        setUser({ username: me.username, email: me.email })
        setStatus('authed')
      })
      .catch((err) => {
        // 401 - токен протух или чужой, забываем его.
        // Если сервер просто недоступен (например, идёт деплой), токен оставляем,
        // чтобы после перезагрузки страницы игрок снова оказался внутри
        if (err instanceof ApiError && err.status === 401) {
          clearToken()
        }
        setStatus('guest')
      })
  }, [])

  function finishAuth(data: AuthResponse) {
    saveToken(data.token)
    setUser({ username: data.username })
    setStatus('authed')
  }

  async function login(loginValue: string, password: string) {
    finishAuth(await loginRequest(loginValue, password))
  }

  // после регистрации не входим: сначала игрок подтверждает почту по ссылке
  async function register(username: string, email: string, password: string) {
    const data = await registerRequest(username, email, password)
    return data.email
  }

  // игрок пришёл по ссылке из письма - сервер подтверждает почту и сразу пускает
  async function verifyEmail(token: string) {
    finishAuth(await verifyEmailRequest(token))
  }

  // новый пароль по ссылке из письма - после этого сразу входим
  async function resetPassword(token: string, password: string) {
    finishAuth(await resetPasswordRequest(token, password))
  }

  function logout() {
    clearToken()
    setUser(null)
    setStatus('guest')
  }

  return (
    <AuthContext.Provider value={{ user, status, login, register, verifyEmail, resetPassword, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

// Так страницы достают данные: const { user, logout } = useAuth()
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth можно вызывать только внутри AuthProvider')
  }
  return value
}
