import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The production build is served from GitHub Pages at /perfume-website/
// (override with BASE_PATH). Local dev keeps serving from /.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? (process.env.BASE_PATH || '/perfume-website/') : '/',
  plugins: [react()],
  test: {
    include: ['src/**/*.test.{js,jsx}', 'supabase/functions/**/*.test.ts'],
  },
}))
