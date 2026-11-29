import { useState } from 'react'
import { signIn, signUp } from './api.js'

function AuthPage({ mode }) {
  const isSignUp = mode === 'signup'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      const credentials = { email, password }
      if (isSignUp) credentials.name = name
      if (isSignUp) {
        await signUp(credentials)
      } else {
        await signIn(credentials)
      }
      window.location.assign('/')
    } catch (requestError) {
      setError(requestError.message)
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <a className="brand auth-brand" href="/" aria-label="Stay Somewhere home">
        <span className="brand-mark">s.</span>
        <span>Stay Somewhere</span>
      </a>
      <section className="auth-layout">
        <div className="auth-photo" role="img" aria-label="Bright hotel room">
          <div className="auth-photo-copy">
            <h1>Book your next stay with ease.</h1>
          </div>
        </div>
        <div className="auth-panel">
          <h2>{isSignUp ? 'Create an account' : 'Sign in'}</h2>
          <p className="auth-intro">
            {isSignUp
              ? 'Save your guest details and manage your upcoming bookings in one place.'
              : 'Welcome back. Sign in to view or manage your bookings.'}
          </p>
          <form className="auth-form" onSubmit={submit}>
            {isSignUp && (
              <label>
                Full name
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                maxLength={254}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                minLength={isSignUp ? 8 : undefined}
                maxLength={72}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {isSignUp && <span className="auth-hint">At least 8 characters.</span>}
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="modal-submit" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <p className="auth-switch">
            {isSignUp ? 'Already have an account?' : 'New to Stay Somewhere?'}{' '}
            <a href={isSignUp ? '/signin' : '/signup'}>
              {isSignUp ? 'Sign in' : 'Create an account'}
            </a>
          </p>
          <a className="auth-back-link" href="/">← Back to rooms</a>
        </div>
      </section>
    </main>
  )
}

export default AuthPage
