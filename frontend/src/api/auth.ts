import { apiRequest } from './client'

// Что сервер отвечает на вход и на подтверждение почты
export type AuthResponse = {
  token: string
  username: string
}

export type Me = {
  username: string
  email: string
  // свежий токен, чтобы вход продлевался при каждом визите
  token: string
}

export function loginRequest(login: string, password: string) {
  return apiRequest<AuthResponse>('/api/login', {
    method: 'POST',
    body: { login, password },
  })
}

// после регистрации токена нет, сервер только говорит, куда ушло письмо
export function registerRequest(username: string, email: string, password: string) {
  return apiRequest<{ email: string }>('/api/register', {
    method: 'POST',
    body: { username, email, password },
  })
}

// token - это кусок ссылки из письма
export function verifyEmailRequest(token: string) {
  return apiRequest<AuthResponse>('/api/verify-email', {
    method: 'POST',
    body: { token },
  })
}

export function resendVerificationRequest(login: string) {
  return apiRequest<{ ok: boolean }>('/api/resend-verification', {
    method: 'POST',
    body: { login },
  })
}

// просим письмо со ссылкой на сброс пароля
export function forgotPasswordRequest(login: string) {
  return apiRequest<{ ok: boolean }>('/api/forgot-password', {
    method: 'POST',
    body: { login },
  })
}

// token - кусок ссылки из письма, password - новый пароль
export function resetPasswordRequest(token: string, password: string) {
  return apiRequest<AuthResponse>('/api/reset-password', {
    method: 'POST',
    body: { token, password },
  })
}

export function meRequest() {
  return apiRequest<Me>('/api/me')
}
