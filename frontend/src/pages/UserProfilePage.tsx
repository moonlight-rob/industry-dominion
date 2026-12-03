import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { profileRequest, type Profile } from '../api/users'
import { Avatar } from '../components/Avatar'
import { FriendButton } from '../components/FriendButton'

// Чужой профиль: /profile/ник. Сюда ведут ссылки из лидеров, друзей и истории.
export function UserProfilePage() {
  const { username = '' } = useParams()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState('')

  // Отдельной функцией, чтобы перезагрузить после нажатия "Добавить в друзья".
  const load = useCallback(() => {
    profileRequest(username)
      .then((data) => {
        setProfile(data)
        setError('')
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Не получилось загрузить профиль'))
  }, [username])

  useEffect(load, [load])

  if (error) {
    return (
      <main className="page">
        <section className="panel panel-empty">
          <h2>{error}</h2>
          <Link to="/leaderboard" className="btn btn-dark">
            К таблице лидеров
          </Link>
        </section>
      </main>
    )
  }

  if (!profile) {
    return (
      <main className="page">
        <p className="panel-empty">Загружаем профиль...</p>
      </main>
    )
  }

  const winRate = profile.matches ? Math.round((profile.wins / profile.matches) * 100) : 0
  const since = new Date(profile.created_at).toLocaleDateString('ru-RU')

  return (
    <main className="page">
      <h1 className="page-title">Профиль игрока</h1>

      <section className="panel">
        <div className="profile-head">
          <Avatar name={profile.username} frame={profile.frame} avatarVersion={profile.avatar_version} />
          <div>
            <h2 className="profile-name">{profile.username}</h2>
            <p className="muted">
              {profile.online ? 'В сети' : 'Не в сети'} | в игре с {since}
            </p>
          </div>
        </div>
        <br />
        <div className="stats">
          <div className="stat">
            <small>ELO</small>
            <b>{profile.elo}</b>
          </div>
          <div className="stat">
            <small>Матчей с людьми</small>
            <b>{profile.matches}</b>
          </div>
          <div className="stat">
            <small>Побед</small>
            <b>{winRate}%</b>
          </div>
          <div className="stat">
            <small>Побед над ботом</small>
            <b>
              {profile.bot_wins} из {profile.bot_matches}
            </b>
          </div>
        </div>
        <br />
        <FriendButton username={profile.username} status={profile.friend_status} onChange={load} />
        {profile.friend_status === 'me' && (
          <Link to="/profile" className="btn btn-dark">
            Настроить свой профиль
          </Link>
        )}
      </section>
    </main>
  )
}
