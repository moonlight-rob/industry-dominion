import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { getToken } from '../api/client'
import { EMOTES } from '../game/cardInfo'
import type { GameView, Side } from '../game/types'
import { useAuth } from './AuthContext'

// одно websocket-соединение на вкладку: поиск, лобби, приглашения, матч

export type LobbyInfo = {
  code: string
  name: string
  host: string
  guest: string | null
  guestReady: boolean
  private: boolean
  spectators: boolean
  turnSeconds: number
  // только в общем списке
  players?: number
}

export type LiveGame = {
  id: string
  players: [string, string]
  mode: 'casual' | 'rank'
  turn: number
}

export type Invite = {
  from: string
  code: string
  lobbyName: string
}

export type QueueState = {
  status: 'idle' | 'searching'
  mode?: 'casual' | 'rank'
  // когда начали искать, для таймера
  since?: number
}

type OnlineValue = {
  connected: boolean
  online: number
  lobbies: LobbyInfo[]
  live: LiveGame[]
  queue: QueueState
  lobby: LobbyInfo | null
  invites: Invite[]
  // мой матч или тот, что смотрю
  game: GameView | null
  // id моего идущего матча
  gameId: string | null
  emote: { side: Side; text: string; at: number } | null
  gameError: { text: string; at: number } | null
  notice: string
  // эмоции, доступные в матче
  emotes: string[]
  send: (type: string, data?: Record<string, unknown>) => void
  dismissInvite: (code: string) => void
  clearNotice: () => void
  forgetGame: () => void
}

const OnlineContext = createContext<OnlineValue | null>(null)

const RECONNECT_MS = 2000
const PING_MS = 25_000

export function OnlineProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const navigate = useNavigate()
  const socketRef = useRef<WebSocket | null>(null)
  // navigate меняется при каждом переходе. держим в ref, иначе соединение
  // переоткрывалось бы на каждой странице и сервер выкидывал бы из лобби
  const navigateRef = useRef(navigate)
  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  const [connected, setConnected] = useState(false)
  const [online, setOnline] = useState(0)
  const [lobbies, setLobbies] = useState<LobbyInfo[]>([])
  const [live, setLive] = useState<LiveGame[]>([])
  const [queue, setQueue] = useState<QueueState>({ status: 'idle' })
  const [lobby, setLobby] = useState<LobbyInfo | null>(null)
  const [invites, setInvites] = useState<Invite[]>([])
  const [game, setGame] = useState<GameView | null>(null)
  const [gameId, setGameId] = useState<string | null>(null)
  const [emote, setEmote] = useState<OnlineValue['emote']>(null)
  const [gameError, setGameError] = useState<OnlineValue['gameError']>(null)
  const [notice, setNotice] = useState('')
  const [emotes, setEmotes] = useState<string[]>(EMOTES)

  // разбор одного сообщения сервера
  const handleMessage = useCallback(
    (message: Record<string, any>) => {
      switch (message.type) {
        case 'hello':
          setOnline(message.online)
          setLobbies(message.lobbies)
          setLive(message.live)
          setLobby(message.lobby)
          setQueue(message.queue.status === 'searching' ? { ...message.queue, since: Date.now() } : { status: 'idle' })
          setGameId(message.gameId)
          setEmotes(message.emotes)
          break
        case 'online':
          setOnline(message.count)
          break
        case 'lobbies':
          setLobbies(message.list)
          break
        case 'live':
          setLive(message.games)
          break
        case 'queue':
          setQueue(message.status === 'searching' ? { status: 'searching', mode: message.mode, since: Date.now() } : { status: 'idle' })
          break
        case 'lobby':
          setLobby(message.lobby)
          if (message.message) setNotice(message.message)
          break
        case 'invite':
          setInvites((old) => [...old.filter((i) => i.code !== message.code), message as Invite])
          break
        case 'notice':
        case 'error':
          setNotice(message.message)
          break
        case 'game.start':
          // матч начался - сразу на стол, откуда бы ни были
          setGameId(message.gameId)
          setQueue({ status: 'idle' })
          setLobby(null)
          navigateRef.current('/game')
          break
        case 'game':
          setGame(message.view)
          break
        case 'game.error':
          setGameError({ text: message.message, at: Date.now() })
          break
        case 'emote':
          setEmote({ side: message.side, text: message.text, at: Date.now() })
          break
      }
    },
    [],
  )

  // подключаемся после входа, при обрыве - снова через 2 сек
  useEffect(() => {
    if (status !== 'authed') return
    let stopped = false
    let reconnectTimer: ReturnType<typeof setTimeout>
    let pingTimer: ReturnType<typeof setInterval>

    function connect() {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
      const socket = new WebSocket(`${protocol}://${location.host}/api/ws`)
      socketRef.current = socket

      socket.onopen = () => {
        // токен первым сообщением, не в адресе
        socket.send(JSON.stringify({ type: 'auth', token: getToken() }))
        setConnected(true)
        // cloudflare рвёт молчащие соединения
        pingTimer = setInterval(() => socket.send(JSON.stringify({ type: 'ping' })), PING_MS)
      }
      socket.onmessage = (event) => {
        try {
          handleMessage(JSON.parse(event.data))
        } catch {
          // битое сообщение пропускаем
        }
      }
      socket.onclose = () => {
        setConnected(false)
        clearInterval(pingTimer)
        if (!stopped) reconnectTimer = setTimeout(connect, RECONNECT_MS)
      }
    }

    connect()
    return () => {
      stopped = true
      clearTimeout(reconnectTimer)
      clearInterval(pingTimer)
      socketRef.current?.close()
      socketRef.current = null
    }
  }, [status, handleMessage])

  // useCallback - чтобы send был один и тот же, его кладут в зависимости эффектов
  const send = useCallback((type: string, data: Record<string, unknown> = {}) => {
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setNotice('Нет связи с сервером, переподключаемся...')
      return
    }
    socket.send(JSON.stringify({ type, ...data }))
  }, [])

  function dismissInvite(code: string) {
    setInvites((old) => old.filter((i) => i.code !== code))
  }

  // ушли со стола после конца матча
  function forgetGame() {
    setGame(null)
    setGameId(null)
  }

  const value: OnlineValue = {
    connected,
    online,
    lobbies,
    live,
    queue,
    lobby,
    invites,
    game,
    gameId,
    emote,
    gameError,
    notice,
    emotes,
    send,
    dismissInvite,
    clearNotice: () => setNotice(''),
    forgetGame,
  }

  return <OnlineContext.Provider value={value}>{children}</OnlineContext.Provider>
}

export function useOnline() {
  const value = useContext(OnlineContext)
  if (!value) {
    throw new Error('useOnline можно вызывать только внутри OnlineProvider')
  }
  return value
}
