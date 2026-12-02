import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Logo from '../../components/ui/Logo'
import { useAuth } from '../../context/AuthContext'
import { useBackend } from '../../lib/backend'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { adminLogin, DEMO_ADMIN, demoAdminAllowed } from '../../services/adminService'
import { adminSignIn } from '../../services/authService'
import '../admin.css'

export default function Login() {
  useDocumentTitle('Admin sign in')
  const navigate = useNavigate()
  const { isAdmin, loading, refresh } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && isAdmin) return <Navigate to="/admin" replace />

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (useBackend) {
        await adminSignIn(form.email, form.password)
      } else {
        await adminLogin(form.email, form.password)
        refresh()
      }
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  const fill = () => setForm(DEMO_ADMIN)

  if (!useBackend && !demoAdminAllowed) {
    return (
      <div className="a-login">
        <div className="a-login__card form">
          <div className="a-login__logo"><Logo size="md" /></div>
          <h1>Admin sign in</h1>
          <p className="form__error" role="alert">Admin sign-in is not connected yet. Add the Supabase keys to the site settings to enable it.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="a-login">
      <form className="a-login__card form" onSubmit={onSubmit}>
        <div className="a-login__logo"><Logo size="md" /></div>
        <h1>Admin sign in</h1>
        <p className="muted small">Manage products, orders and reports.</p>
        <label className="field"><span>Email</span><input type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        {error && <p className="form__error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {!useBackend && (
          <div className="a-login__demo">
            <span>Demo mode (browser only)</span>
            <code>{DEMO_ADMIN.email}</code>
            <code>{DEMO_ADMIN.password}</code>
            <button type="button" className="link-btn small" onClick={fill}>Fill demo credentials</button>
          </div>
        )}
      </form>
    </div>
  )
}
