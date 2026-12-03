import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { equipItem, shopRequest, type ShopItem } from '../api/shop'
import { deleteAvatar, profileRequest, uploadAvatar, type Profile } from '../api/users'
import { Avatar } from '../components/Avatar'
import { useAuth } from '../context/AuthContext'
import { useLocalStorage } from '../hooks/useLocalStorage'

// Значки на витрине пока хранятся только в браузере.
const allBadges = ['Чемпион', 'Слесарь', 'Серия побед', 'Молниеносный']
const MAX_BADGES = 3
const AVATAR_SIZE = 128

// Картинку любого размера ужимаем в браузере до 128x128, на сервер уходит уже маленькая.
function shrinkImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = AVATAR_SIZE
      canvas.height = AVATAR_SIZE
      // Обрезаем по центру до квадрата.
      const side = Math.min(image.width, image.height)
      const x = (image.width - side) / 2
      const y = (image.height - side) / 2
      canvas.getContext('2d')?.drawImage(image, x, y, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
      URL.revokeObjectURL(image.src)
      resolve(canvas.toDataURL('image/png'))
    }
    image.onerror = () => reject(new Error('Не получилось открыть картинку'))
    image.src = URL.createObjectURL(file)
  })
}

export function ProfilePage() {
  const { user } = useAuth()
  const username = user?.username ?? ''
  const [badges, saveBadges] = useLocalStorage<string[]>('dominion_badges', ['Чемпион'])
  const [draftBadges, setDraftBadges] = useState<string[]>(badges)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [frames, setFrames] = useState<ShopItem[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(() => {
    if (!username) return
    profileRequest(username)
      .then(setProfile)
      .catch(() => {})
    // Рамки - только купленные в магазине.
    shopRequest()
      .then((data) => setFrames(data.items.filter((item) => item.kind === 'frame' && item.owned)))
      .catch(() => {})
  }, [username])

  useEffect(load, [load])

  async function run(action: () => Promise<unknown>, okText: string) {
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(okText)
      load()
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'Не получилось')
    }
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Нужна картинка')
      return
    }
    run(async () => uploadAvatar(await shrinkImage(file)), 'Аватар обновлён')
  }

  function toggleBadge(badge: string) {
    if (draftBadges.includes(badge)) {
      setDraftBadges(draftBadges.filter((b) => b !== badge))
    } else if (draftBadges.length < MAX_BADGES) {
      setDraftBadges([...draftBadges, badge])
    }
  }

  function saveShowcase(event: FormEvent) {
    event.preventDefault()
    saveBadges(draftBadges)
    setMessage('Витрина сохранена')
  }

  const matches = profile?.matches ?? 0
  const winRate = matches ? Math.round(((profile?.wins ?? 0) / matches) * 100) : 0

  return (
    <main className="page">
      <h1 className="page-title">Профиль</h1>

      <div className="grid-2">
        <section className="panel">
          <div className="profile-head">
            <Avatar name={username} frame={profile?.frame} avatarVersion={profile?.avatar_version} />
            <div>
              <h2 className="profile-name">{username}</h2>
              <Link to={`/profile/${encodeURIComponent(username)}`} className="muted small">
                Как профиль видят другие
              </Link>
              <div className="row">
                {badges.map((badge) => (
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
              <b>{profile?.elo ?? '-'}</b>
            </div>
            <div className="stat">
              <small>Матчей с людьми</small>
              <b>{matches}</b>
            </div>
            <div className="stat">
              <small>Побед</small>
              <b>{winRate}%</b>
            </div>
            <div className="stat">
              <small>Побед над ботом</small>
              <b>
                {profile?.bot_wins ?? 0} из {profile?.bot_matches ?? 0}
              </b>
            </div>
          </div>
        </section>

        <section className="panel">
          <h2>Настроить профиль</h2>
          {message && <p className="form-ok">{message}</p>}
          {error && <p className="form-error">{error}</p>}

          <p className="label">Аватар</p>
          <div className="row">
            {/* Обычный input type=file, спрятан под кнопкой. */}
            <label className="btn btn-dark btn-small">
              Загрузить картинку
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={chooseFile} />
            </label>
            {(profile?.avatar_version ?? 0) > 0 && (
              <button className="btn btn-ghost btn-small" onClick={() => run(deleteAvatar, 'Аватар удалён')}>
                Убрать
              </button>
            )}
          </div>
          <p className="muted small">Картинка обрежется до квадрата 128x128.</p>
          <br />

          <div className="field">
            <label htmlFor="frame">Рамка аватара</label>
            <select
              id="frame"
              value={profile?.frame ?? 'none'}
              onChange={(e) => {
                const item = e.target.value === 'none' ? 'frame-none' : `frame-${e.target.value}`
                run(() => equipItem(item), 'Рамка надета')
              }}
            >
              <option value="none">Без рамки</option>
              {frames.map((frame) => (
                <option key={frame.id} value={frame.value}>
                  {frame.name}
                </option>
              ))}
            </select>
            <small className="muted">
              Новые рамки - в <Link to="/shop">магазине</Link>.
            </small>
          </div>

          <div className="field">
            <label htmlFor="login-name">Логин</label>
            <input id="login-name" value={username} disabled />
          </div>

          <form onSubmit={saveShowcase}>
            <p className="label">
              Значки на витрину ({draftBadges.length} из {MAX_BADGES})
            </p>
            {allBadges.map((badge) => (
              <label key={badge} className="checkbox">
                <input
                  type="checkbox"
                  checked={draftBadges.includes(badge)}
                  // Три уже выбрали - остальные не даём.
                  disabled={!draftBadges.includes(badge) && draftBadges.length >= MAX_BADGES}
                  onChange={() => toggleBadge(badge)}
                />
                {badge}
              </label>
            ))}
            <br />
            <button type="submit" className="btn btn-primary">
              Сохранить витрину
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
