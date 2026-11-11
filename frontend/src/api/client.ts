// Тут всё общение с бэкендом. Страницы не вызывают fetch сами, а идут через apiRequest.

const TOKEN_KEY = 'dominion_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

// Своя ошибка, чтобы знать код ответа (например 401 - не авторизован)
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST'
  body?: unknown
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }

  // если игрок вошёл, прикладываем его токен к запросу
  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    // сюда попадаем, если сервер вообще не ответил
    throw new ApiError(0, 'Нет связи с сервером. Попробуйте позже.')
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new ApiError(response.status, readErrorMessage(data))
  }

  return data as T
}

// FastAPI присылает ошибку то строкой, то списком. Достаём понятный текст.
function readErrorMessage(data: { detail?: unknown }) {
  if (typeof data.detail === 'string') {
    return data.detail
  }
  if (Array.isArray(data.detail) && data.detail[0]?.msg) {
    return String(data.detail[0].msg)
  }
  return 'Ошибка сервера'
}
