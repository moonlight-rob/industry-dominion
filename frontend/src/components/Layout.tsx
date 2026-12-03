import { Outlet } from 'react-router-dom'
import { Header } from './Header'
import { OnlineOverlays } from './OnlineOverlays'

// Шапка сверху, страница под ней. Это для всех страниц после входа.
export function Layout() {
  return (
    <>
      <Header />
      <OnlineOverlays />
      <Outlet />
    </>
  )
}
