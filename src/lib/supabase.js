// Browser Supabase client. Uses only the publishable key — all access is limited by Row Level Security.
// The secret key / JWT secret must never be imported here (see .env).
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseConfigured = Boolean(url && key)

if (!supabaseConfigured) {
  console.warn('Supabase env vars missing — copy .env.example to .env and fill it in.')
}

export const supabase = supabaseConfigured ? createClient(url, key) : null
