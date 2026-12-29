/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Caminhos relativos: o mesmo build funciona no GitHub Pages e atrás do nginx.
  base: './',
  server: {
    // Em desenvolvimento, /api vai para o back-end Spring Boot. Sem CORS.
    proxy: { '/api': 'http://localhost:8000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testes/setup.ts'],
    env: { VITE_MODO_DEMO: 'true' },
  },
})
