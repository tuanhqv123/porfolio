import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // `npm run dev` in one terminal + `npm run dev:worker` in another
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
})
