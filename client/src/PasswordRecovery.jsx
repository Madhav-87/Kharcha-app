import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { apiRequest } from './api'
import './Login.css'

function PasswordRecovery() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isReset = location.pathname === '/reset-password'
  const token = searchParams.get('token') || ''
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmMismatch, setConfirmMismatch] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (isReset && !token) {
      setError('This reset link is missing its token. Request a new link to continue.')
      return
    }
    if (isReset && password !== confirmPassword) {
      setConfirmMismatch(true)
      setError('')
      document.getElementById('confirm-password')?.focus()
      return
    }

    setIsSubmitting(true)
    try {
      if (isReset) {
        await apiRequest('/auth/reset-password/', {
          method: 'POST',
          body: JSON.stringify({ token, password, confirm_password: confirmPassword }),
        })
        setMessage('Your password has been changed. You can now sign in with the new password.')
        navigate('/reset-password', { replace: true })
      } else {
        await apiRequest('/auth/forgot-password/', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        })
        setMessage('If an active account uses that email, check its inbox for a reset link. The response does not reveal whether the address is registered.')
      }
    } catch (requestError) {
      setError(requestError.message || 'We could not complete that request. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-container password-recovery-container">
        <aside className="login-info" aria-label="About Kharcha">
          <div className="brand">
            <span className="brand-icon" aria-hidden="true">₹</span>
            <span>Kharcha</span>
          </div>
          <div className="info-content">
            <h1>{isReset ? 'Choose a new password.' : 'Get back to your account.'}</h1>
            <p>{isReset ? 'Use a strong password you do not use elsewhere.' : 'We will send a reset link if the email matches an active account.'}</p>
          </div>
          <div className="preview" aria-hidden="true">
            <p className="preview-title">Your money, in view.</p>
          </div>
        </aside>

        <section className="login-form-section">
          <div className="mobile-brand">
            <span className="brand-icon" aria-hidden="true">₹</span>
            <span>Kharcha</span>
          </div>
          <header className="form-header">
            <h2 id="password-recovery-title">{isReset ? 'Reset your password' : 'Forgot your password?'}</h2>
            <p>{isReset ? 'Enter and confirm your new password.' : 'Enter the email address on your account.'}</p>
          </header>

          {error && <div className="form-alert" role="alert">{error}</div>}
          {message ? (
            <div className="password-recovery-success" role="status">
              <p>{message}</p>
              <button type="button" className="login-button" onClick={() => navigate('/')}>Back to sign in</button>
            </div>
          ) : isReset && !token ? (
            <div className="password-recovery-success">
              <p role="alert">This reset link is missing its token. Request a new link to continue.</p>
              <Link className="login-button" to="/forgot-password">Request a reset link</Link>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              aria-labelledby="password-recovery-title"
              method="post"
              action={isReset ? "/api/v1/auth/reset-password/" : "/api/v1/auth/forgot-password/"}
            >
              {isReset && <input type="hidden" name="token" value={token} />}
              {isReset ? <>
                <div className="form-group">
                  <label htmlFor="new-password">New password</label>
                  <input id="new-password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={256} aria-describedby="new-password-hint" value={password} onChange={(event) => { setPassword(event.target.value); setConfirmMismatch(false); setError('') }} required />
                  <p className="hint" id="new-password-hint">Use at least 10 characters.</p>
                </div>
                <div className="form-group">
                  <label htmlFor="confirm-password">Confirm new password</label>
                  <input id="confirm-password" name="confirm_password" type="password" autoComplete="new-password" minLength={10} maxLength={256} value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); setConfirmMismatch(false); setError('') }} aria-invalid={confirmMismatch} aria-describedby={confirmMismatch ? 'confirm-password-error' : undefined} required />
                  {confirmMismatch && <p id="confirm-password-error" className="field-error">The passwords do not match.</p>}
                </div>
              </> : <div className="form-group">
                <label htmlFor="recovery-email">Email</label>
                <input id="recovery-email" name="email" type="email" autoComplete="email" maxLength={255} value={email} onChange={(event) => { setEmail(event.target.value); setError('') }} required />
              </div>}

              <button type="submit" className="login-button" disabled={isSubmitting}>
                {isSubmitting ? 'Please wait…' : isReset ? 'Change password' : 'Send reset link'}
              </button>
            </form>
          )}

          <p className="signup-text"><Link className="link-button" to="/">Back to sign in</Link></p>
        </section>
      </div>
    </main>
  )
}

export default PasswordRecovery
