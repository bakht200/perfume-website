// Who is signed in. Backend mode reads the Supabase session and the `profiles` row (role).
// Demo mode uses the browser-only admin session so the admin can still be explored without a database.
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { db, useBackend } from '../lib/backend'
import { adminLogout, getAdminSession } from '../services/adminService'
import { signOut as signOutBackend } from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => (useBackend ? null : getAdminSession()))
  const [profile, setProfile] = useState(null)
  const [ready, setReady] = useState(!useBackend)

  useEffect(() => {
    if (!useBackend) return undefined
    let active = true
    const apply = async (s) => {
      let p = null
      if (s) {
        const { data } = await db().from('profiles').select('id, full_name, phone, role').eq('id', s.user.id).maybeSingle()
        p = data ?? null
      }
      if (!active) return
      setSession(s)
      setProfile(p)
      setReady(true)
    }
    db().auth.getSession().then(({ data }) => apply(data.session))
    const { data: sub } = db().auth.onAuthStateChange((_event, s) => apply(s))
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo(() => {
    if (!useBackend) {
      const user = session ? { email: session.email, name: session.name } : null
      return {
        loading: false,
        user,
        profile: null,
        isAdmin: Boolean(user),
        refresh: () => setSession(getAdminSession()),
        signOut: async () => {
          adminLogout()
          setSession(null)
        },
      }
    }
    const user = session?.user ?? null
    return {
      loading: !ready,
      user: user ? { id: user.id, email: user.email, name: profile?.full_name ?? '' } : null,
      profile,
      isAdmin: profile?.role === 'admin',
      refresh: () => {},
      signOut: async () => {
        await signOutBackend()
        setSession(null)
        setProfile(null)
      },
    }
  }, [session, profile, ready])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
