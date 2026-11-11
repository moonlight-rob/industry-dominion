import { Outlet } from 'react-router-dom'
import { Header } from './Header'

// Общий каркас для всех страниц после входа: сверху шапка, ниже сама страница.
// Outlet - это место, куда роутер подставит нужную страницу.
export function Layout() {
  return (
    <>
      <Header />
      <Outlet />
    </>
  )
}
