import { useEffect, useState } from 'react'
import { notificationsRequest } from '../api/friends'

const EVERY_MS = 30_000
const REFRESH_EVENT = 'dominion:refresh'

// Позвать после покупки: шапка сразу перечитает монеты, не дожидаясь 30 секунд.
export function refreshNotifications() {
  window.dispatchEvent(new Event(REFRESH_EVENT))
}

// Раз в 30 секунд спрашиваем сервер, нет ли новых заявок.
// Заодно сервер видит, что мы в сети.
export function useNotifications() {
  const [friendRequests, setFriendRequests] = useState(0)
  const [coins, setCoins] = useState<number | null>(null)

  useEffect(() => {
    function check() {
      notificationsRequest()
        .then((data) => {
          setFriendRequests(data.friend_requests)
          setCoins(data.coins)
        })
        // Не ответил - не страшно, спросим в следующий раз.
        .catch(() => {})
    }
    check()
    const timer = setInterval(check, EVERY_MS)
    window.addEventListener(REFRESH_EVENT, check)
    return () => {
      clearInterval(timer)
      window.removeEventListener(REFRESH_EVENT, check)
    }
  }, [])

  return { friendRequests, coins }
}
