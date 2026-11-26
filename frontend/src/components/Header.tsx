import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const links = [
  { to: '/play', title: 'Играть' },
  { to: '/profile', title: 'Профиль' },
  { to: '/friends', title: 'Друзья' },
  { to: '/leaderboard', title: 'Лидеры' },
  { to: '/history', title: 'История' },
  { to: '/shop', title: 'Магазин' },
]

export function Header() {
  const { user, logout } = useAuth()
  // Бургер на телефоне открыт или нет.
  const [menuOpen, setMenuOpen] = useState(false)

  // Ткнули в пункт - закрываем меню, а то оно так и висит.
  const closeMenu = () => setMenuOpen(false)

  return (
    <header className={menuOpen ? 'header open' : 'header'}>
      <Link to="/" className="logo" onClick={closeMenu}>
        Industry Dominion
      </Link>

      <button
        className="burger"
        aria-label="Открыть меню"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        ☰
      </button>

      <nav className="nav">
        {links.map((link) => (
          // Класс active NavLink вешает сам, ничего делать не надо.
          <NavLink key={link.to} to={link.to} onClick={closeMenu}>
            {link.title}
          </NavLink>
        ))}
      </nav>

      <div className="user-box">
        <span className="user-name">{user?.username}</span>
        <Link to="/settings" className="btn btn-dark btn-small" onClick={closeMenu}>
          Настройки
        </Link>
        <button className="btn btn-ghost btn-small" onClick={logout}>
          Выйти
        </button>
      </div>
    </header>
  )
}
