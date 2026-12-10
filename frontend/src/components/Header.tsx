import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../hooks/useNotifications'

// Профиль открывается кликом по своему нику справа.
const links = [
  { to: '/play', title: 'Играть' },
  { to: '/decks', title: 'Колоды' },
  { to: '/friends', title: 'Друзья' },
  { to: '/leaderboard', title: 'Лидеры' },
  { to: '/history', title: 'История' },
  { to: '/shop', title: 'Магазин' },
  { to: '/news', title: 'Новости' },
  { to: '/rules', title: 'Правила' },
]

export function Header() {
  const { user, logout } = useAuth()
  const { friendRequests, coins } = useNotifications()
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
            {/* Кружок с числом новых заявок в друзья. */}
            {link.to === '/friends' && friendRequests > 0 && (
              <span className="nav-badge" aria-label={`новых заявок: ${friendRequests}`}>
                {friendRequests}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="user-box">
        <Link to="/profile" className="user-name" onClick={closeMenu} title="Мой профиль">
          {user?.username}
        </Link>
        {coins !== null && (
          <Link to="/shop" className="coins-box" onClick={closeMenu} title="Монеты">
            {coins} мон.
          </Link>
        )}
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
