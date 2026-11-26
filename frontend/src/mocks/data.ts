// Заглушки. Уберём, когда на сервере появятся нормальные запросы.

export type Leader = {
  place: number
  username: string
  elo: number
  wins: number
}

export const leaders: Leader[] = [
  { place: 1, username: 'Zaklepka', elo: 2480, wins: 117 },
  { place: 2, username: 'Kochegar77', elo: 2310, wins: 96 },
  { place: 3, username: 'nightshift', elo: 2090, wins: 81 },
  { place: 4, username: 'Manometr', elo: 1860, wins: 70 },
  { place: 5, username: 'old_dispatcher', elo: 1640, wins: 57 },
  { place: 6, username: 'Shesterenka', elo: 1575, wins: 49 },
  { place: 7, username: 'tihiy_tokar', elo: 1495, wins: 41 },
]

export type Match = {
  id: string
  result: 'win' | 'lose'
  opponent: string
  date: string
  turns: number
  duration: string
  myHp: number
  opponentHp: number
  eloChange: number
  deck: string
}

export const matches: Match[] = [
  {
    id: 'M-9921',
    result: 'win',
    opponent: 'Zaklepka',
    date: 'Сегодня, 18:30',
    turns: 14,
    duration: '12 мин 40 сек',
    myHp: 7,
    opponentHp: 0,
    eloChange: 25,
    deck: 'Уголь и сталь',
  },
  {
    id: 'M-8412',
    result: 'lose',
    opponent: 'Kochegar77',
    date: 'Вчера, 21:15',
    turns: 19,
    duration: '18 мин 05 сек',
    myHp: 0,
    opponentHp: 4,
    eloChange: -18,
    deck: 'Уголь и сталь',
  },
  {
    id: 'M-8107',
    result: 'win',
    opponent: 'tihiy_tokar',
    date: '9 ноября, 20:02',
    turns: 11,
    duration: '9 мин 12 сек',
    myHp: 15,
    opponentHp: 0,
    eloChange: 12,
    deck: 'Нефть и химия',
  },
]

export type GameMode = 'rank' | 'casual'

export type Lobby = {
  id: string
  name: string
  host: string
  players: number
  mode: GameMode
  spectators: boolean
}

export const lobbies: Lobby[] = [
  { id: '42152', name: 'Вечерняя смена', host: 'Zaklepka', players: 1, mode: 'rank', spectators: true },
  { id: '88511', name: 'Для новичков', host: 'Kochegar77', players: 1, mode: 'casual', spectators: false },
  { id: '10294', name: 'Проверяю новую колоду', host: 'nightshift', players: 1, mode: 'casual', spectators: true },
  { id: '55120', name: 'Рейтинг до 1600', host: 'Shesterenka', players: 2, mode: 'rank', spectators: true },
]

export type Friend = {
  username: string
  elo: number
  status: 'online' | 'in_game' | 'offline'
}

export const friends: Friend[] = [
  { username: 'Zaklepka', elo: 2480, status: 'in_game' },
  { username: 'Kochegar77', elo: 2310, status: 'online' },
  { username: 'nightshift', elo: 2090, status: 'offline' },
]

export const statusText: Record<Friend['status'], string> = {
  online: 'В сети',
  in_game: 'В бою',
  offline: 'Не в сети',
}

export const modeText: Record<GameMode, string> = {
  rank: 'Рейтинговый',
  casual: 'Обычный',
}
