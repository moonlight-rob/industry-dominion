import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Пускает дальше только тех, кто вошёл. Остальных отправляет на страницу входа.
export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  // пока сервер не ответил, не знаем, вошёл человек или нет
  if (status === 'checking') {
    return <div className="loading">Проверяем пропуск...</div>
  }

  if (status === 'guest') {
    // запоминаем, куда человек шёл, чтобы вернуть его туда после входа
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
