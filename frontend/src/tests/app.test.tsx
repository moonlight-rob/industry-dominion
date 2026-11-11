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

describe('запоминание входа', () => {
  it('при открытии сайта меняет токен на свежий', async () => {
    localStorage.setItem('dominion_token', 'old-token')
    mockFetch(200, { username: 'steelhand', email: 'steel@mail.uk', token: 'new-token' })
    renderApp('/')

    expect(await screen.findByText('С возвращением, steelhand')).toBeInTheDocument()
    expect(localStorage.getItem('dominion_token')).toBe('new-token')
  })

  it('протухший токен забывает', async () => {
    localStorage.setItem('dominion_token', 'old-token')
    mockFetch(401, { detail: 'Нужна авторизация' })
    renderApp('/')

    expect(await screen.findByRole('button', { name: 'Войти' })).toBeInTheDocument()
    expect(localStorage.getItem('dominion_token')).toBeNull()
  })

  it('если сервер недоступен, токен не стирает', async () => {
    localStorage.setItem('dominion_token', 'old-token')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('нет сети')))
    renderApp('/')

    expect(await screen.findByRole('button', { name: 'Войти' })).toBeInTheDocument()
    expect(localStorage.getItem('dominion_token')).toBe('old-token')
  })
})

describe('подтверждение почты', () => {
  it('после регистрации просит проверить почту и не пускает на сайт', async () => {
    mockFetch(200, { email: 'steel@mail.uk' })
    renderApp('/login')

    await userEvent.click(screen.getByRole('button', { name: 'Регистрация' }))
    await userEvent.type(screen.getByLabelText('Логин'), 'steelhand')
    await userEvent.type(screen.getByLabelText('Email'), 'steel@mail.uk')
    await userEvent.type(screen.getByLabelText('Пароль'), 'goodpassword')
    await userEvent.type(screen.getByLabelText('Повторите пароль'), 'goodpassword')
    await userEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }))

    expect(await screen.findByText('Проверьте почту')).toBeInTheDocument()
    expect(screen.getByText('steel@mail.uk')).toBeInTheDocument()
    expect(localStorage.getItem('dominion_token')).toBeNull()
  })

  it('если почта не подтверждена, предлагает отправить письмо ещё раз', async () => {
    mockFetch(403, { detail: 'Почта не подтверждена. Проверьте письмо' })
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Логин или email'), 'steelhand')
    await userEvent.type(screen.getByLabelText('Пароль'), 'goodpassword')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(await screen.findByText('Почта не подтверждена. Проверьте письмо')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Отправить письмо ещё раз' })).toBeInTheDocument()
  })

  it('ссылка из письма подтверждает почту и открывает главную', async () => {
    const fake = mockFetch(200, { token: 'abc', username: 'steelhand' })
    renderApp('/verify?token=secret-link')

    expect(await screen.findByText('С возвращением, steelhand')).toBeInTheDocument()
    expect(localStorage.getItem('dominion_token')).toBe('abc')
    // запрос ушёл ровно один раз и с кодом из ссылки
    expect(fake).toHaveBeenCalledTimes(1)
    expect(JSON.parse(fake.mock.calls[0][1].body)).toEqual({ token: 'secret-link' })
  })

  it('по старой ссылке показывает ошибку и ведёт ко входу', async () => {
    mockFetch(400, { detail: 'Ссылка неверная или уже использована' })
    renderApp('/verify?token=old')

    expect(await screen.findByText('Ссылка неверная или уже использована')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ко входу' })).toBeInTheDocument()
  })
})

describe('пароль', () => {
  it('при регистрации ловит несовпадение паролей и не идёт на сервер', async () => {
    const fake = mockFetch(200, { email: 'steel@mail.uk' })
    renderApp('/login')

    await userEvent.click(screen.getByRole('button', { name: 'Регистрация' }))
    await userEvent.type(screen.getByLabelText('Логин'), 'steelhand')
    await userEvent.type(screen.getByLabelText('Email'), 'steel@mail.uk')
    await userEvent.type(screen.getByLabelText('Пароль'), 'goodpassword')
    await userEvent.type(screen.getByLabelText('Повторите пароль'), 'otherpassword')
    await userEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }))

    expect(screen.getByText('Пароли не совпадают')).toBeInTheDocument()
    expect(fake).not.toHaveBeenCalled()
  })

  it('со входа можно перейти к сбросу и запросить письмо', async () => {
    const fake = mockFetch(200, { ok: true })
    renderApp('/login')

    await userEvent.click(screen.getByRole('link', { name: 'Забыли пароль?' }))
    await userEvent.type(screen.getByLabelText('Логин или email'), 'steelhand')
    await userEvent.click(screen.getByRole('button', { name: 'Отправить ссылку' }))

    expect(await screen.findByText(/Если такой аккаунт есть/)).toBeInTheDocument()
    expect(JSON.parse(fake.mock.calls[0][1].body)).toEqual({ login: 'steelhand' })
  })

  it('по ссылке из письма задаёт новый пароль и пускает на сайт', async () => {
    const fake = mockFetch(200, { token: 'abc', username: 'steelhand' })
    renderApp('/reset-password?token=reset-link')

    await userEvent.type(screen.getByLabelText('Новый пароль'), 'newpassword')
    await userEvent.type(screen.getByLabelText('Повторите пароль'), 'newpassword')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить пароль' }))

    expect(await screen.findByText('С возвращением, steelhand')).toBeInTheDocument()
    expect(JSON.parse(fake.mock.calls[0][1].body)).toEqual({
      token: 'reset-link',
      password: 'newpassword',
    })
  })

  it('короткий новый пароль ловит сам, без сервера', async () => {
    const fake = mockFetch(200, {})
    renderApp('/reset-password?token=reset-link')

    await userEvent.type(screen.getByLabelText('Новый пароль'), 'short')
    await userEvent.type(screen.getByLabelText('Повторите пароль'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить пароль' }))

    expect(screen.getByText('Пароль должен быть от 8 до 128 символов')).toBeInTheDocument()
    expect(fake).not.toHaveBeenCalled()
  })
})

describe('форма входа', () => {
  it('короткий пароль и пустой логин ловит до отправки', async () => {
    const fake = mockFetch(200, {})
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Пароль'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(screen.getByText('Введите логин или email')).toBeInTheDocument()
    expect(screen.getByText('Пароль должен быть от 8 до 128 символов')).toBeInTheDocument()
    expect(fake).not.toHaveBeenCalled()
  })

  it('при регистрации проверяет длину логина и формат почты', async () => {
    const fake = mockFetch(200, {})
    renderApp('/login')

    await userEvent.click(screen.getByRole('button', { name: 'Регистрация' }))
    await userEvent.type(screen.getByLabelText('Логин'), 'ab')
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }))

    expect(screen.getByText('Логин должен быть от 3 до 32 символов')).toBeInTheDocument()
    expect(screen.getByText('Введите email в формате name@example.com')).toBeInTheDocument()
    expect(fake).not.toHaveBeenCalled()
  })

  it('кнопка "Показать пароль" меняет тип поля и не отправляет форму', async () => {
    const fake = mockFetch(200, {})
    renderApp('/login')
    const password = screen.getByLabelText('Пароль')

    expect(password).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Показать пароль' }))
    expect(password).toHaveAttribute('type', 'text')
    await userEvent.click(screen.getByRole('button', { name: 'Скрыть пароль' }))
    expect(password).toHaveAttribute('type', 'password')
    expect(fake).not.toHaveBeenCalled()
  })

  it('пока идёт запрос, кнопка заблокирована и пишет "Входим..."', async () => {
    // ответ сервера "висит", пока мы сами его не отпустим
    let answer: (value: unknown) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn().mockReturnValue(new Promise((resolve) => (answer = resolve))),
    )
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Логин или email'), 'steelhand')
    await userEvent.type(screen.getByLabelText('Пароль'), 'goodpassword')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))

    expect(screen.getByRole('button', { name: 'Входим...' })).toBeDisabled()

    answer({ ok: false, status: 401, json: () => Promise.resolve({ detail: 'Неверный логин или пароль' }) })
    expect(await screen.findByRole('button', { name: 'Войти' })).toBeEnabled()
  })

  it('при смене вкладки логин остаётся, а пароль очищается', async () => {
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Логин или email'), 'steelhand')
    await userEvent.type(screen.getByLabelText('Пароль'), 'goodpassword')
    await userEvent.click(screen.getByRole('button', { name: 'Регистрация' }))

    expect(screen.getByLabelText('Логин')).toHaveValue('steelhand')
    expect(screen.getByLabelText('Пароль')).toHaveValue('')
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
