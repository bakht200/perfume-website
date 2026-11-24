import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The production build is served from GitHub Pages at /perfume-website/.
// Local dev keeps serving from /.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/perfume-website/' : '/',
  plugins: [react()],
}))
