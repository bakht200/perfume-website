// Sign-in, sign-up and admin access. Pages call these functions only.
import { db, dbError, useBackend, unwrap } from '../lib/backend'

const siteUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}`

export async function signIn(email, password) {
  const { error } = await db().auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message)
}

// Returns true when the account must confirm its email first.
export async function signUp({ name, email, phone, password }) {
  const { data, error } = await db().auth.signUp({
    email: email.trim(),
    password,
    options: { data: { full_name: name.trim(), phone: phone.trim() }, emailRedirectTo: `${siteUrl()}account` },
  })
  if (error) throw new Error(error.message)
  return !data.session
}

export async function signOut() {
  if (!useBackend) return
  const { error } = await db().auth.signOut()
  if (error) throw dbError(error)
}

// Admin sign-in: signs in, then refuses accounts that are not admins.
export async function adminSignIn(email, password) {
  await signIn(email, password)
  const { data: { user } } = await db().auth.getUser()
  const profile = unwrap(await db().from('profiles').select('role').eq('id', user.id).maybeSingle())
  if (profile?.role !== 'admin') {
    await signOut()
    throw new Error('This account does not have admin access.')
  }
}

export async function resetPassword(email) {
  const { error } = await db().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${siteUrl()}account` })
  if (error) throw new Error(error.message)
}
