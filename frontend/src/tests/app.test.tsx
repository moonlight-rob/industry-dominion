import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { LobbyBrowser } from '../components/play/LobbyBrowser'
import { AuthProvider } from '../context/AuthContext'
import { SettingsProvider } from '../context/SettingsContext'
import { OnlineProvider } from '../context/OnlineContext'

// как в main.tsx, но с MemoryRouter
function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <SettingsProvider>
          <OnlineProvider>
            <App />
          </OnlineProvider>
        </SettingsProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('сайт', () => {
  it('без входа закрытая страница отправляет на вход', () => {
    renderApp('/profile')
    expect(screen.getByRole('button', { name: 'Войти' })).toBeInTheDocument()
  })

  it('форма входа ловит ошибки до отправки', async () => {
    // fetch не должен вызываться
    const fakeFetch = vi.fn()
    vi.stubGlobal('fetch', fakeFetch)
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Пароль'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(screen.getByText('Введите логин или email')).toBeInTheDocument()
    expect(screen.getByText('Пароль должен быть от 8 до 128 символов')).toBeInTheDocument()
    expect(fakeFetch).not.toHaveBeenCalled()
  })

  it('в лобби можно войти только после выбора', async () => {
    const onJoin = vi.fn()
    const lobbies = [
      { code: '42152', name: 'Вечерняя смена', host: 'Zaklepka', guest: null, guestReady: false, private: false, spectators: true, turnSeconds: 60, players: 1 },
      { code: '88511', name: 'Для новичков', host: 'Kochegar77', guest: null, guestReady: false, private: false, spectators: false, turnSeconds: 90, players: 1 },
    ]
    render(<LobbyBrowser lobbies={lobbies} onJoin={onJoin} />)

    const button = screen.getByRole('button', { name: 'Войти в выбранное лобби' })
    expect(button).toBeDisabled()

    await userEvent.click(screen.getByText('Для новичков'))
    await userEvent.click(button)
    expect(onJoin).toHaveBeenCalledWith('88511')
  })
})
