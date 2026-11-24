import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'

// UI only for now. Phase 5 wires this to Supabase Auth (sign in / sign up).
export default function SignIn() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('signin')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const onSubmit = (e) => {
    e.preventDefault()
    // TODO(supabase): supabase.auth.signInWithPassword / signUp
    navigate('/account')
  }

  return (
    <div className="container page split">
      <SmartImage src="/images/lifestyle/signin.jpg" alt="Shah Legacy" ratio="4 / 5" />
      <form className="form" onSubmit={onSubmit}>
        <h1>{mode === 'signin' ? 'Welcome back' : 'Create account'}</h1>
        {mode === 'signup' && <input name="name" placeholder="Full name" required value={form.name} onChange={onChange} />}
        <input name="email" type="email" placeholder="Email" required value={form.email} onChange={onChange} />
        <input name="password" type="password" placeholder="Password" required value={form.password} onChange={onChange} />
        <button className="btn" type="submit">{mode === 'signin' ? 'Sign in' : 'Sign up'}</button>
        <button type="button" className="link-btn" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
          {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
        </button>
      </form>
    </div>
  )
}
