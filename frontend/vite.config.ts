/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  server: {
    // в режиме разработки запросы /api уходят на бэкенд (uvicorn на 8000 порту)
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },

  test: {
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
  },
})
