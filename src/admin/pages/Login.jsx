import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Logo from '../../components/ui/Logo'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { adminLogin, DEMO_ADMIN, getAdminSession } from '../../services/adminService'
import '../admin.css'

export default function Login() {
  useDocumentTitle('Admin sign in')
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (getAdminSession()) return <Navigate to="/admin" replace />

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await adminLogin(form.email, form.password)
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  const fill = () => setForm(DEMO_ADMIN)

  return (
    <div className="a-login">
      <form className="a-login__card form" onSubmit={onSubmit}>
        <div className="a-login__logo"><Logo size="md" /></div>
        <h1>Admin sign in</h1>
        <p className="muted small">Manage products, orders and custom perfume requests.</p>
        <label className="field"><span>Email</span><input type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        {error && <p className="form__error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="a-login__demo">
          <span>Demo access (until Supabase Auth)</span>
          <code>{DEMO_ADMIN.email}</code>
          <code>{DEMO_ADMIN.password}</code>
          <button type="button" className="link-btn small" onClick={fill}>Fill demo credentials</button>
        </div>
      </form>
    </div>
  )
}
