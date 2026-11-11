// Подключаем удобные проверки вроде toBeInTheDocument() и чистим всё после каждого теста
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  localStorage.clear()
})
