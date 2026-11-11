import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Пункты меню. Хочешь новый раздел - добавь строчку сюда.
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
  // открыто ли меню на телефоне
  const [menuOpen, setMenuOpen] = useState(false)

  // после клика по пункту меню на телефоне его надо закрыть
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
          // NavLink сам добавляет класс active, если мы сейчас на этой странице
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
