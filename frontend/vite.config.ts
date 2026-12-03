/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  server: {
    // в режиме разработки запросы /api уходят на бэкенд (uvicorn на 8000 порту)
    proxy: {
      // ws: true - чтобы websocket игры тоже проксировался
      '/api': { target: 'http://127.0.0.1:8000', ws: true },
    },
  },

  test: {
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
  },
})
