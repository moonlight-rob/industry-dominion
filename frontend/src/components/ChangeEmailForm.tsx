import { useState, type FormEvent } from 'react'
import { changeEmailRequest } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'

// Смена почты. Старая работает, пока не нажмут ссылку в письме на новую.
export function ChangeEmailForm() {
  const { user } = useAuth()
  const [newEmail, setNewEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSentTo('')
    setBusy(true)
    try {
      const data = await changeEmailRequest(password, newEmail.trim())
      setSentTo(data.email)
      setPassword('')
      setNewEmail('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не получилось')
    }
    setBusy(false)
  }

  return (
    <form onSubmit={handleSubmit}>
      <p>
        Сейчас: <b>{user?.email ?? '...'}</b>
      </p>
      <p className="muted small">Почту видите только вы, в профиле её больше не показываем.</p>
      <br />
      <div className="field">
        <label htmlFor="new-email">Новая почта</label>
        <input
          id="new-email"
          type="email"
          autoComplete="email"
          required
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="email-password">Текущий пароль</label>
        <input
          id="email-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      {error && <p className="form-error">{error}</p>}
      {sentTo && (
        <p className="form-ok">
          Письмо отправлено на {sentTo}. Почта сменится, когда вы откроете ссылку из письма.
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Отправляем...' : 'Сменить почту'}
      </button>
    </form>
  )
}
