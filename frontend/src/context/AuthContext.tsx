import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { loginRequest, meRequest, registerRequest, type AuthResponse } from '../api/auth'
import { clearToken, getToken, saveToken } from '../api/client'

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
  register: (username: string, email: string, password: string) => Promise<void>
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
        setUser(me)
        setStatus('authed')
      })
      .catch(() => {
        // токен протух или чужой, просто забываем его
        clearToken()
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

  async function register(username: string, email: string, password: string) {
    finishAuth(await registerRequest(username, email, password))
  }

  function logout() {
    clearToken()
    setUser(null)
    setStatus('guest')
  }

  return (
    <AuthContext.Provider value={{ user, status, login, register, logout }}>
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
