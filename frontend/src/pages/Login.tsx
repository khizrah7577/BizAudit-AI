import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { supabase } from '../lib/auth'

export default function Login() {
  const [signup, setSignup] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase) return
    const form = new FormData(e.currentTarget)
    const credentials = { email: String(form.get('email')), password: String(form.get('password')) }
    setBusy(true)
    const { data, error } = signup ? await supabase.auth.signUp(credentials) : await supabase.auth.signInWithPassword(credentials)
    setBusy(false)
    if (error) setMessage(error.message)
    else if (data.session) navigate('/dashboard')
    else setMessage('Check your email to confirm your account, then sign in.')
  }

  return (
    <main className="wash grid min-h-screen place-items-center px-4">
      <div className="card w-full max-w-md p-8 sm:p-10">
        <Logo />
        <h1 className="mb-5 mt-8 text-3xl">{signup ? 'Create your account' : 'Sign in'}</h1>
        {!supabase ? (
          <><p className="text-muted">Sign-in is not set up on this deployment. You can still run audits as a guest.</p><Link to="/dashboard" className="btn-primary mt-5 w-full">Continue as guest</Link></>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <input className="input" name="email" type="email" required placeholder="Email" aria-label="Email" autoComplete="email" />
            <input className="input" name="password" type="password" required minLength={8} placeholder="Password" aria-label="Password" autoComplete={signup ? 'new-password' : 'current-password'} />
            <button className="btn-primary w-full" disabled={busy}>{signup ? 'Sign up' : 'Sign in'}</button>
            {message && <p role="alert" className="rounded-2xl bg-peach p-3 text-sm">{message}</p>}
            <button type="button" className="link text-sm" onClick={() => { setSignup(!signup); setMessage(null) }}>{signup ? 'I already have an account' : 'Create an account'}</button>
          </form>
        )}
      </div>
    </main>
  )
}
