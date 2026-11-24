import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import Icon from '../components/ui/Icon'
import { useDocumentTitle } from '../lib/useDocumentTitle'

// UI only for now. Phase 5 wires this to Supabase Auth (sign in / sign up).
export default function SignIn() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('signin')
  const [show, setShow] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  useDocumentTitle(mode === 'signin' ? 'Sign in' : 'Create account')

  const onSubmit = (e) => {
    e.preventDefault()
    // TODO(supabase): supabase.auth.signInWithPassword / signUp
    navigate('/account')
  }

  return (
    <div className="auth">
      <div className="auth__media"><SmartImage src="/images/lifestyle/signin.jpg" alt="Woman holding a perfume bottle" fill position="50% 25%" priority /></div>
      <div className="auth__panel">
        <form className="form auth__form" onSubmit={onSubmit}>
          <p className="eyebrow">{mode === 'signin' ? 'Welcome back' : 'Join Shahs Legacy'}</p>
          <h1>{mode === 'signin' ? 'Sign in' : 'Create account'}</h1>
          <p className="muted">{mode === 'signin' ? 'Access your orders, wishlist and saved details.' : 'Save your favourites and check out faster.'}</p>
          {mode === 'signup' && <label className="field"><span>Full name</span><input name="name" autoComplete="name" required value={form.name} onChange={onChange} /></label>}
          <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required value={form.email} onChange={onChange} /></label>
          <label className="field field--password">
            <span>Password</span>
            <input name="password" type={show ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required minLength={6} value={form.password} onChange={onChange} />
            <button type="button" className="field__toggle" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
          </label>
          <button className="btn btn--block" type="submit">{mode === 'signin' ? 'Sign in' : 'Create account'} <Icon name="arrow" size={16} /></button>
          <button type="button" className="link-btn" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
            {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
