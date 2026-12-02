import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import Icon from '../components/ui/Icon'
import { useAuth } from '../context/AuthContext'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useBackend } from '../lib/backend'
import { resetPassword, signIn, signUp } from '../services/authService'

export default function SignIn() {
  const navigate = useNavigate()
  const { user, loading } = useAuth()
  const [mode, setMode] = useState('signin')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  useDocumentTitle(mode === 'signin' ? 'Sign in' : 'Create account')

  if (useBackend && !loading && user) return <Navigate to="/account" replace />

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    // Demo mode (no database connected): keep the old behaviour so the storefront can still be explored.
    if (!useBackend) return navigate('/account')
    setBusy(true)
    try {
      if (mode === 'signin') {
        await signIn(form.email, form.password)
        navigate('/account', { replace: true })
      } else {
        const needsConfirm = await signUp(form)
        if (needsConfirm) setNotice(`We sent a confirmation link to ${form.email}. Open it to activate your account, then sign in.`)
        else navigate('/account', { replace: true })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const forgot = async () => {
    if (!form.email.trim()) return setError('Enter your email above first, then tap “Forgot password”.')
    setError('')
    try {
      await resetPassword(form.email)
      setNotice(`If an account exists for ${form.email}, a reset link is on its way.`)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="auth">
      <div className="auth__media"><SmartImage src="/images/lifestyle/signin.jpg" alt="Woman holding a perfume bottle" fill position="50% 25%" priority /></div>
      <div className="auth__panel">
        <form className="form auth__form" onSubmit={onSubmit} noValidate={false}>
          <p className="eyebrow">{mode === 'signin' ? 'Welcome back' : 'Join Shahs Legacy'}</p>
          <h1>{mode === 'signin' ? 'Sign in' : 'Create account'}</h1>
          <p className="muted">{mode === 'signin' ? 'Access your orders and saved details.' : 'Track your orders and check out faster.'}</p>
          {mode === 'signup' && <label className="field"><span>Full name</span><input name="name" autoComplete="name" required value={form.name} onChange={onChange} /></label>}
          {mode === 'signup' && <label className="field"><span>Phone</span><input name="phone" type="tel" autoComplete="tel" required value={form.phone} onChange={onChange} /></label>}
          <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required value={form.email} onChange={onChange} /></label>
          <label className="field field--password">
            <span>Password</span>
            <input name="password" type={show ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required minLength={6} value={form.password} onChange={onChange} />
            <button type="button" className="field__toggle" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
          </label>
          {error && <p className="form__error" role="alert">{error}</p>}
          {notice && <p className="form__notice" role="status">{notice}</p>}
          <button className="btn btn--block" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'} {!busy && <Icon name="arrow" size={16} />}
          </button>
          {mode === 'signin' && useBackend && <button type="button" className="link-btn small" onClick={forgot}>Forgot password?</button>}
          <button type="button" className="link-btn" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setNotice('') }}>
            {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
