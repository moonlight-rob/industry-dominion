// Временные данные, пока на сервере нет нужных запросов.
// Когда появится API, страницы будут брать то же самое с бэкенда.

export type Leader = {
  place: number
  username: string
  elo: number
  wins: number
}

export const leaders: Leader[] = [
  { place: 1, username: 'CyberBoss', elo: 2500, wins: 120 },
  { place: 2, username: 'IronMechanic', elo: 2350, wins: 98 },
  { place: 3, username: 'QuantumUser', elo: 2100, wins: 84 },
  { place: 4, username: 'SteamHammer_99', elo: 1850, wins: 72 },
  { place: 5, username: 'BrassGear', elo: 1620, wins: 55 },
  { place: 6, username: 'CoalBaron', elo: 1580, wins: 51 },
  { place: 7, username: 'Rivet', elo: 1490, wins: 40 },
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
    opponent: 'CyberBoss',
    date: 'Сегодня, 18:30',
    turns: 14,
    duration: '12 мин 40 сек',
    myHp: 7,
    opponentHp: 0,
    eloChange: 25,
    deck: 'Доменный пресс',
  },
  {
    id: 'M-8412',
    result: 'lose',
    opponent: 'IronMechanic',
    date: 'Вчера, 21:15',
    turns: 19,
    duration: '18 мин 05 сек',
    myHp: 0,
    opponentHp: 4,
    eloChange: -18,
    deck: 'Доменный пресс',
  },
  {
    id: 'M-8107',
    result: 'win',
    opponent: 'Rivet',
    date: '9 ноября, 20:02',
    turns: 11,
    duration: '9 мин 12 сек',
    myHp: 15,
    opponentHp: 0,
    eloChange: 12,
    deck: 'Химическая атака',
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
  { id: '42152', name: 'Железный кулак', host: 'CyberBoss', players: 1, mode: 'rank', spectators: true },
  { id: '88511', name: 'Паровые дюны', host: 'IronMechanic', players: 1, mode: 'casual', spectators: false },
  { id: '10294', name: 'Тестовый стенд', host: 'QuantumUser', players: 1, mode: 'casual', spectators: true },
  { id: '55120', name: 'Без пощады', host: 'CoalBaron', players: 2, mode: 'rank', spectators: true },
]

export type Friend = {
  username: string
  elo: number
  status: 'online' | 'in_game' | 'offline'
}

export const friends: Friend[] = [
  { username: 'CyberBoss', elo: 2500, status: 'in_game' },
  { username: 'IronMechanic', elo: 2350, status: 'online' },
  { username: 'QuantumUser', elo: 2100, status: 'offline' },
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
