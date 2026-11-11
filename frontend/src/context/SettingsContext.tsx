import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'

// Настройки клиента. Хранятся только в браузере, на сервер не уходят.

export type Keybinds = {
  attack: string
  draw: string
  log: string
  emotes: string
}

export type Settings = {
  potatoMode: boolean
  showHints: boolean
  muteOpponentEmotes: boolean
  keybinds: Keybinds
}

export const defaultSettings: Settings = {
  potatoMode: false,
  showHints: true,
  muteOpponentEmotes: false,
  keybinds: { attack: 'Space', draw: 'D', log: 'L', emotes: 'E' },
}

type SettingsValue = {
  settings: Settings
  saveSettings: (settings: Settings) => void
}

const SettingsContext = createContext<SettingsValue | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, saveSettings] = useLocalStorage<Settings>('dominion_settings', defaultSettings)

  // режим картошки вешает класс на body, а стили сами всё упрощают
  useEffect(() => {
    document.body.classList.toggle('potato', settings.potatoMode)
  }, [settings.potatoMode])

  return (
    <SettingsContext.Provider value={{ settings, saveSettings }}>{children}</SettingsContext.Provider>
  )
}

export function useSettings() {
  const value = useContext(SettingsContext)
  if (!value) {
    throw new Error('useSettings можно вызывать только внутри SettingsProvider')
  }
  return value
}
