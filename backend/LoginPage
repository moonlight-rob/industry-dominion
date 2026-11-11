import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import LoginPage from './LoginPage';

const fetchMock = jest.fn();

const mockResponse = (ok: boolean, body: unknown) =>
  ({ ok, json: jest.fn().mockResolvedValue(body) } as unknown as Response);

const getBody = (callIndex = 0) =>
  JSON.parse((fetchMock.mock.calls[callIndex][1] as RequestInit).body as string);

// Кнопка-глаз не имеет текстового имени, поэтому ищем по классу
const getToggleButton = (container: HTMLElement) =>
  container.querySelector('.toggle-password') as HTMLButtonElement;

let alertSpy: jest.SpyInstance;
let consoleErrorSpy: jest.SpyInstance;

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  localStorage.clear();
  alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
  consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  alertSpy.mockRestore();
  consoleErrorSpy.mockRestore();
});

describe('LoginPage: переключение вкладок', () => {
  it('по умолчанию показывает форму входа', () => {
    render(<LoginPage />);

    expect(screen.getByRole('heading', { name: 'Вход в систему' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Регистрация' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Вход' })).toHaveClass('active');
    expect(screen.getByRole('button', { name: 'Регистрация' })).not.toHaveClass('active');
  });

  it('переключается на регистрацию и обратно', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByRole('button', { name: 'Регистрация' }));
    expect(screen.getByRole('heading', { name: 'Регистрация' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Вход в систему' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Регистрация' })).toHaveClass('active');

    await user.click(screen.getByRole('button', { name: 'Вход' }));
    expect(screen.getByRole('heading', { name: 'Вход в систему' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Вход' })).toHaveClass('active');
  });

  it('сбрасывает введённые данные при смене вкладки (форма размонтируется)', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText('Логин или Email'), 'alice');
    await user.click(screen.getByRole('button', { name: 'Регистрация' }));
    await user.click(screen.getByRole('button', { name: 'Вход' }));

    expect(screen.getByLabelText('Логин или Email')).toHaveValue('');
  });
});

describe('LoginPage: атрибуты полей', () => {
  it('форма входа содержит ограничения валидации', () => {
    render(<LoginPage />);

    const username = screen.getByLabelText('Логин или Email');
    const password = screen.getByLabelText('Пароль');

    expect(username).toBeRequired();
    expect(username).toHaveAttribute('minLength', '3');
    expect(username).toHaveAttribute('maxLength', '32');
    expect(password).toBeRequired();
    expect(password).toHaveAttribute('minLength', '8');
    expect(password).toHaveAttribute('maxLength', '128');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
  });

  it('форма регистрации содержит ограничения валидации', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);
    await user.click(screen.getByRole('button', { name: 'Регистрация' }));

    const username = screen.getByLabelText('Придумайте логин');
    const email = screen.getByLabelText('Ваш Email');
    const password = screen.getByLabelText('Придумайте пароль');

    expect(username).toBeRequired();
    expect(username).toHaveAttribute('minLength', '3');
    expect(username).toHaveAttribute('maxLength', '32');
    expect(email).toBeRequired();
    expect(email).toHaveAttribute('type', 'email');
    expect(password).toBeRequired();
    expect(password).toHaveAttribute('minLength', '8');
    expect(password).toHaveAttribute('autocomplete', 'new-password');
  });
});

describe('LoginPage: показ и скрытие пароля', () => {
  it('переключает видимость пароля во входе', async () => {
    const user = userEvent.setup();
    const { container } = render(<LoginPage />);
    const password = screen.getByLabelText('Пароль');

    expect(password).toHaveAttribute('type', 'password');

    await user.click(getToggleButton(container));
    expect(password).toHaveAttribute('type', 'text');

    await user.click(getToggleButton(container));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('переключает видимость пароля в регистрации', async () => {
    const user = userEvent.setup();
    const { container } = render(<LoginPage />);
    await user.click(screen.getByRole('button', { name: 'Регистрация' }));
    const password = screen.getByLabelText('Придумайте пароль');

    expect(password).toHaveAttribute('type', 'password');
    await user.click(getToggleButton(container));
    expect(password).toHaveAttribute('type', 'text');
  });

  it('кнопка-глаз не отправляет форму', async () => {
    const user = userEvent.setup();
    const { container } = render(<LoginPage />);

    await user.click(getToggleButton(container));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('видимость пароля во входе и в регистрации независима', async () => {
    const user = userEvent.setup();
    const { container } = render(<LoginPage />);

    await user.click(getToggleButton(container)); // показали пароль во входе
    await user.click(screen.getByRole('button', { name: 'Регистрация' }));

    expect(screen.getByLabelText('Придумайте пароль')).toHaveAttribute('type', 'password');
  });
});

describe('LoginPage: вход', () => {
  const fillAndSubmit = async (
    user: ReturnType<typeof userEvent.setup>,
    login = 'alice',
    password = 'secret123'
  ) => {
    await user.type(screen.getByLabelText('Логин или Email'), login);
    await user.type(screen.getByLabelText('Пароль'), password);
    await user.click(screen.getByRole('button', { name: 'Войти' }));
  };

  it('успешный вход: отправляет запрос, сохраняет токен и приветствует', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(true, { token: 'jwt-123', username: 'alice' }));
    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmit(user);

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Привет, alice!'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/login',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
    );
    expect(getBody()).toEqual({ login: 'alice', password: 'secret123' });
    expect(localStorage.getItem('token')).toBe('jwt-123');
  });

  it('передаёт email в поле login, если пользователь вошёл по email', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(true, { token: 't', username: 'alice' }));
    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmit(user, 'alice@example.com');

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(getBody().login).toBe('alice@example.com');
  });

  it('показывает detail из ответа сервера при ошибке и не сохраняет токен', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(false, { detail: 'Неверный пароль' }));
    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmit(user);

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Неверный пароль'));
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('показывает сообщение по умолчанию, если в ошибке нет detail', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(false, {}));
    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmit(user);

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Ошибка входа'));
  });

  it('при сетевой ошибке показывает сообщение и пишет в console.error', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Network down'));
    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmit(user);

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Ошибка подключения к серверу')
    );
    expect(consoleErrorSpy).toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('при невалидном JSON в ответе с ошибкой попадает в catch', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: jest.fn().mockRejectedValue(new SyntaxError('Unexpected token')),
    } as unknown as Response);
    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmit(user);

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Ошибка подключения к серверу')
    );
  });

  it('блокирует кнопку и меняет текст на время запроса, затем возвращает', async () => {
    let resolveFetch!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );
    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmit(user);

    const loadingButton = await screen.findByRole('button', { name: 'Загрузка...' });
    expect(loadingButton).toBeDisabled();

    resolveFetch(mockResponse(true, { token: 't', username: 'alice' }));

    const idleButton = await screen.findByRole('button', { name: 'Войти' });
    expect(idleButton).toBeEnabled();
  });

  it('возвращает кнопку в исходное состояние и после ошибки', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(false, { detail: 'Ошибка' }));
    const user = userEvent.setup();
    render(<LoginPage />);

    await fillAndSubmit(user);

    expect(await screen.findByRole('button', { name: 'Войти' })).toBeEnabled();
  });

  it('не отправляет запрос, если форма пустая (сработала HTML-валидация)', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('LoginPage: регистрация', () => {
  const openRegisterAndSubmit = async (
    user: ReturnType<typeof userEvent.setup>,
    values = { username: 'bob', email: 'bob@example.com', password: 'password123' }
  ) => {
    await user.click(screen.getByRole('button', { name: 'Регистрация' }));
    await user.type(screen.getByLabelText('Придумайте логин'), values.username);
    await user.type(screen.getByLabelText('Ваш Email'), values.email);
    await user.type(screen.getByLabelText('Придумайте пароль'), values.password);
    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
  };

  it('успешная регистрация: отправляет запрос, сохраняет токен и уведомляет', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(true, { token: 'jwt-456', username: 'bob' }));
    const user = userEvent.setup();
    render(<LoginPage />);

    await openRegisterAndSubmit(user);

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Аккаунт bob успешно создан!')
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/register',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
    );
    expect(getBody()).toEqual({
      username: 'bob',
      email: 'bob@example.com',
      password: 'password123',
    });
    expect(localStorage.getItem('token')).toBe('jwt-456');
  });

  it('показывает detail из ответа сервера (например, логин занят)', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(false, { detail: 'Логин уже занят' }));
    const user = userEvent.setup();
    render(<LoginPage />);

    await openRegisterAndSubmit(user);

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Логин уже занят'));
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('показывает сообщение по умолчанию, если в ошибке нет detail', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(false, {}));
    const user = userEvent.setup();
    render(<LoginPage />);

    await openRegisterAndSubmit(user);

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Ошибка регистрации'));
  });

  it('при сетевой ошибке показывает сообщение и пишет в console.error', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Network down'));
    const user = userEvent.setup();
    render(<LoginPage />);

    await openRegisterAndSubmit(user);

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith('Ошибка подключения к серверу')
    );
    expect(consoleErrorSpy).toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('блокирует кнопку и меняет текст на время запроса, затем возвращает', async () => {
    let resolveFetch!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );
    const user = userEvent.setup();
    render(<LoginPage />);

    await openRegisterAndSubmit(user);

    const loadingButton = await screen.findByRole('button', { name: 'Создание...' });
    expect(loadingButton).toBeDisabled();

    resolveFetch(mockResponse(true, { token: 't', username: 'bob' }));

    expect(await screen.findByRole('button', { name: 'Создать аккаунт' })).toBeEnabled();
  });

  it('не отправляет запрос, если форма пустая (сработала HTML-валидация)', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);
    await user.click(screen.getByRole('button', { name: 'Регистрация' }));

    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
