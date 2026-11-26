import { apiRequest } from './client'

// ответ на вход и подтверждение почты
export type AuthResponse = {
  token: string
  username: string
}

export type Me = {
  username: string
  email: string
  // каждый раз новый, чтобы вход продлевался
  token: string
}

export function loginRequest(login: string, password: string) {
  return apiRequest<AuthResponse>('/api/login', {
    method: 'POST',
    body: { login, password },
  })
}

// токена тут нет, только куда ушло письмо
export function registerRequest(username: string, email: string, password: string) {
  return apiRequest<{ email: string }>('/api/register', {
    method: 'POST',
    body: { username, email, password },
  })
}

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

export function forgotPasswordRequest(login: string) {
  return apiRequest<{ ok: boolean }>('/api/forgot-password', {
    method: 'POST',
    body: { login },
  })
}

// token из ссылки в письме
export function resetPasswordRequest(token: string, password: string) {
  return apiRequest<AuthResponse>('/api/reset-password', {
    method: 'POST',
    body: { token, password },
  })
}

export function meRequest() {
  return apiRequest<Me>('/api/me')
}
