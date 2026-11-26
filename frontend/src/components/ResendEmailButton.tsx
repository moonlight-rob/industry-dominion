import { useState } from 'react'
import { resendVerificationRequest } from '../api/auth'
import { ApiError } from '../api/client'

// login - логин или почта
export function ResendEmailButton({ login }: { login: string }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  async function handleClick() {
    setBusy(true)
    setMessage('')

    try {
      await resendVerificationRequest(login)
      setIsError(false)
      setMessage('Письмо отправлено ещё раз. Проверьте и папку "Спам".')
    } catch (err) {
      // напр. сервер просит подождать минуту
      setIsError(true)
      setMessage(err instanceof ApiError ? err.message : 'Не получилось отправить письмо')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {message && <p className={isError ? 'form-error' : 'form-ok'}>{message}</p>}
      <button type="button" className="btn btn-ghost btn-wide" onClick={handleClick} disabled={busy}>
        {busy ? 'Отправляем...' : 'Отправить письмо ещё раз'}
      </button>
    </div>
  )
}
