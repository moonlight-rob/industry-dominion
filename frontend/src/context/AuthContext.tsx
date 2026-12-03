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

// текущий юзер + login/logout для всех страниц

type User = {
  username: string
  email?: string
}

// checking - ждём сервер, guest - не вошёл, authed - вошёл
type Status = 'checking' | 'guest' | 'authed'

type AuthValue = {
  user: User | null
  status: Status
  login: (login: string, password: string) => Promise<void>
  // вернёт почту, куда ушло письмо
  register: (username: string, email: string, password: string) => Promise<string>
  verifyEmail: (token: string) => Promise<void>
  resetPassword: (token: string, password: string) => Promise<void>
  logout: () => void
  // после подтверждения новой почты
  setEmail: (email: string) => void
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<Status>(getToken() ? 'checking' : 'guest')

  // при загрузке проверяем сохранённый токен
  useEffect(() => {
    if (!getToken()) return

    meRequest()
      .then((me) => {
        // меняем на свежий, ещё 7 дней
        saveToken(me.token)
        setUser({ username: me.username, email: me.email })
        setStatus('authed')
      })
      .catch((err) => {
        // 401 - токен протух, выкидываем. сервер лёг (деплой и т.п.) - токен не трогаем
        if (err instanceof ApiError && err.status === 401) {
          clearToken()
        }
        setStatus('guest')
      })
  }, [])

  function finishAuth(data: AuthResponse) {
    saveToken(data.token)
    setUser({ username: data.username, email: data.email })
    setStatus('authed')
  }

  async function login(loginValue: string, password: string) {
    finishAuth(await loginRequest(loginValue, password))
  }

  // после регистрации не входим, сначала подтверждение почты
  async function register(username: string, email: string, password: string) {
    const data = await registerRequest(username, email, password)
    return data.email
  }

  // подтверждение почты сразу логинит
  async function verifyEmail(token: string) {
    finishAuth(await verifyEmailRequest(token))
  }

  // сброс пароля тоже сразу логинит
  async function resetPassword(token: string, password: string) {
    finishAuth(await resetPasswordRequest(token, password))
  }

  function setEmail(email: string) {
    setUser((old) => (old ? { ...old, email } : old))
  }

  function logout() {
    clearToken()
    setUser(null)
    setStatus('guest')
  }

  return (
    <AuthContext.Provider value={{ user, status, login, register, verifyEmail, resetPassword, logout, setEmail }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth можно вызывать только внутри AuthProvider')
  }
  return value
}
