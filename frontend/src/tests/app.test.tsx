import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { apiRequest } from '../api/client'
import { LobbyBrowser } from '../components/play/LobbyBrowser'
import { AuthProvider } from '../context/AuthContext'
import { SettingsProvider } from '../context/SettingsContext'

// Рисуем всё приложение так же, как в main.tsx, только с "ненастоящим" адресом
function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <SettingsProvider>
          <App />
        </SettingsProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}

// Подменяем fetch, чтобы тесты не ходили на настоящий сервер
function mockFetch(status: number, body: unknown) {
  const fake = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  })
  vi.stubGlobal('fetch', fake)
  return fake
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('вход', () => {
  it('гостя с закрытой страницы отправляет на вход', () => {
    renderApp('/profile')
    expect(screen.getByRole('button', { name: 'Войти' })).toBeInTheDocument()
  })

  it('показывает ошибку сервера при неверном пароле', async () => {
    mockFetch(401, { detail: 'Неверный логин или пароль' })
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Логин или email'), 'steelhand')
    await userEvent.type(screen.getByLabelText('Пароль'), 'wrongpass')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(await screen.findByText('Неверный логин или пароль')).toBeInTheDocument()
  })

  it('после входа открывает главную с ником', async () => {
    mockFetch(200, { token: 'abc', username: 'steelhand' })
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Логин или email'), 'steelhand')
    await userEvent.type(screen.getByLabelText('Пароль'), 'goodpassword')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(await screen.findByText('С возвращением, steelhand')).toBeInTheDocument()
    expect(localStorage.getItem('dominion_token')).toBe('abc')
  })
})

describe('запросы к серверу', () => {
  it('прикладывает токен к запросу', async () => {
    localStorage.setItem('dominion_token', 'secret')
    const fake = mockFetch(200, {})

    await apiRequest('/api/me')

    const options = fake.mock.calls[0][1]
    expect(options.headers.Authorization).toBe('Bearer secret')
  })
})

describe('список лобби', () => {
  it('кнопка входа включается только после выбора свободного лобби', async () => {
    const onJoin = vi.fn()
    render(<LobbyBrowser onJoin={onJoin} />)

    const joinButton = screen.getByRole('button', { name: 'Войти в выбранное лобби' })
    expect(joinButton).toBeDisabled()

    await userEvent.click(screen.getByText('Паровые дюны'))
    expect(joinButton).toBeEnabled()

    await userEvent.click(joinButton)
    expect(onJoin).toHaveBeenCalledWith(expect.objectContaining({ name: 'Паровые дюны' }))
  })

  it('в заполненное лобби войти нельзя', async () => {
    render(<LobbyBrowser onJoin={vi.fn()} />)
    await userEvent.click(screen.getByText('Без пощады'))
    expect(screen.getByRole('button', { name: 'Лобби заполнено' })).toBeDisabled()
  })
})
