import { useState, type FormEvent } from 'react'
import { Avatar } from '../components/Avatar'
import { useAuth } from '../context/AuthContext'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { matches } from '../mocks/data'

// Внешний вид профиля. Пока хранится в браузере, потом переедет на сервер.
type Look = {
  frame: string
  badges: string[]
}

const defaultLook: Look = { frame: 'none', badges: ['Чемпион'] }

const frames = [
  { id: 'none', title: 'Без рамки' },
  { id: 'copper', title: 'Медная' },
  { id: 'steel', title: 'Стальная' },
  { id: 'brass', title: 'Латунная' },
]

const allBadges = ['Чемпион', 'Слесарь', 'Серия побед', 'Молниеносный']
const MAX_BADGES = 3

export function ProfilePage() {
  const { user } = useAuth()
  const [look, saveLook] = useLocalStorage<Look>('dominion_profile', defaultLook)

  // черновик формы: меняется сразу, а сохраняется только по кнопке
  const [draft, setDraft] = useState<Look>(look)
  const [saved, setSaved] = useState(false)

  // статистику считаем из истории матчей
  const wins = matches.filter((m) => m.result === 'win').length
  const winRate = matches.length ? Math.round((wins / matches.length) * 100) : 0

  function toggleBadge(badge: string) {
    setSaved(false)
    if (draft.badges.includes(badge)) {
      setDraft({ ...draft, badges: draft.badges.filter((b) => b !== badge) })
    } else if (draft.badges.length < MAX_BADGES) {
      setDraft({ ...draft, badges: [...draft.badges, badge] })
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    saveLook(draft)
    setSaved(true)
  }

  const username = user?.username ?? ''

  return (
    <main className="page">
      <h1 className="page-title">Профиль</h1>

      <div className="grid-2">
        <section className="panel">
          <div className="profile-head">
            <Avatar name={username} frame={look.frame} />
            <div>
              <h2 className="profile-name">{username}</h2>
              <p className="muted">{user?.email}</p>
              <div className="row">
                {look.badges.map((badge) => (
                  <span key={badge} className="badge">
                    {badge}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <br />
          <div className="stats">
            <div className="stat">
              <small>ELO</small>
              <b>1500</b>
            </div>
            <div className="stat">
              <small>Матчей</small>
              <b>{matches.length}</b>
            </div>
            <div className="stat">
              <small>Побед</small>
              <b>{winRate}%</b>
            </div>
            <div className="stat">
              <small>Колода</small>
              <b>1</b>
            </div>
          </div>
        </section>

        <form className="panel" onSubmit={handleSubmit}>
          <h2>Настроить профиль</h2>

          <div className="field">
            <label htmlFor="login-name">Логин</label>
            <input id="login-name" value={username} disabled />
            <small className="muted">Сменить логин можно будет 3 раза, когда появится нужный запрос на сервере.</small>
          </div>

          <div className="field">
            <label htmlFor="frame">Рамка аватара</label>
            <select
              id="frame"
              value={draft.frame}
              onChange={(e) => {
                setDraft({ ...draft, frame: e.target.value })
                setSaved(false)
              }}
            >
              {frames.map((frame) => (
                <option key={frame.id} value={frame.id}>
                  {frame.title}
                </option>
              ))}
            </select>
          </div>

          <p className="label">
            Значки на витрину ({draft.badges.length} из {MAX_BADGES})
          </p>
          {allBadges.map((badge) => (
            <label key={badge} className="checkbox">
              <input
                type="checkbox"
                checked={draft.badges.includes(badge)}
                // если уже выбрано три, остальные блокируем
                disabled={!draft.badges.includes(badge) && draft.badges.length >= MAX_BADGES}
                onChange={() => toggleBadge(badge)}
              />
              {badge}
            </label>
          ))}
          <br />

          {saved && <p className="form-ok">Сохранено</p>}
          <button type="submit" className="btn btn-primary">
            Сохранить
          </button>
        </form>
      </div>
    </main>
  )
}
