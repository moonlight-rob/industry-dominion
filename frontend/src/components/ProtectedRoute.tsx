import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// не вошёл - на /login
export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  // ждём ответ /api/me
  if (status === 'checking') {
    return <div className="loading">Проверяем пропуск...</div>
  }

  if (status === 'guest') {
    // from - чтобы после входа вернуть обратно
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
