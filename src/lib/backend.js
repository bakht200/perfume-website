// Chooses where data lives.
// - Supabase (production): used when the VITE_SUPABASE_* keys are set.
// - Browser demo: used when they are not, or when VITE_DATA_MODE=demo (automated tests, offline previews).
import { supabase, supabaseConfigured } from './supabase'

export const useBackend = supabaseConfigured && import.meta.env.VITE_DATA_MODE !== 'demo'

// Supabase client for backend mode. Only call from code paths guarded by `useBackend`.
export function db() {
  if (!supabase) throw new Error('The store is not connected to its database yet.')
  return supabase
}

// Turns a Postgres / PostgREST error into a message fit for the customer or admin.
// Business-rule errors (raised by the database) already read well, so they pass through.
export function dbError(error) {
  const message = error?.message ?? ''
  if (/JWT|not authenticated|permission denied/i.test(message)) return new Error('Please sign in again to continue.')
  return new Error(message || 'Something went wrong. Please try again.')
}

// Unwraps `{ data, error }` responses and throws a friendly error.
export function unwrap({ data, error }) {
  if (error) throw dbError(error)
  return data
}
