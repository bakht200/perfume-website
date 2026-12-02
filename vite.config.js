import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Opens the connection to the Supabase API while the page is still loading (saves a round trip on first data).
const preconnectSupabase = (url) => ({
  name: 'preconnect-supabase',
  transformIndexHtml: () => (url && /^https:\/\//.test(url) ? [{ tag: 'link', attrs: { rel: 'preconnect', href: new URL(url).origin, crossorigin: '' }, injectTo: 'head-prepend' }] : []),
})

// The production build is served from GitHub Pages at /perfume-website/
// (override with BASE_PATH); `vite preview` serves the build the same way. Local dev keeps serving from /.
export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    base: command === 'build' || isPreview ? (process.env.BASE_PATH || '/perfume-website/') : '/',
    plugins: [react(), preconnectSupabase(process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL)],
    test: {
      include: ['src/**/*.test.{js,jsx}', 'supabase/functions/**/*.test.ts'],
    },
  }
})
