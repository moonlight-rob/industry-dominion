import { apiRequest } from './client'

// Что сервер отвечает на вход и регистрацию
export type AuthResponse = {
  token: string
  username: string
}

export type Me = {
  username: string
  email: string
}

export function loginRequest(login: string, password: string) {
  return apiRequest<AuthResponse>('/api/login', {
    method: 'POST',
    body: { login, password },
  })
}

export function registerRequest(username: string, email: string, password: string) {
  return apiRequest<AuthResponse>('/api/register', {
    method: 'POST',
    body: { username, email, password },
  })
}

export function meRequest() {
  return apiRequest<Me>('/api/me')
}
