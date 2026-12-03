import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/game/',
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:' + (process.env.VITE_API_PORT || '8000'),   // VITE_API_PORT lets a second dev backend sit beside the first
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
