import { useEffect, useRef, useState } from 'react'
import { apiRequest, saveSession } from './api'

const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client'

function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google)
  return new Promise((resolve, reject) => {
    let script = document.querySelector(`script[src="${GOOGLE_SCRIPT}"]`)
    if (!script) {
      script = document.createElement('script')
      script.src = GOOGLE_SCRIPT
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
    script.addEventListener('load', () => window.google?.accounts?.id ? resolve(window.google) : reject(new Error('Google sign-in could not be initialized.')), { once: true })
    script.addEventListener('error', () => reject(new Error('Google sign-in is unavailable. Check your connection and try again.')), { once: true })
  })
}

export default function GoogleSignInButton({ remember = false, onSignedIn, onError }) {
  const buttonRef = useRef(null)
  const [error, setError] = useState('')
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

  useEffect(() => {
    let active = true
    if (!clientId || !buttonRef.current) return undefined
    loadGoogleIdentity().then((google) => {
      if (!active || !buttonRef.current) return
      google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          if (!credential) {
            const message = 'Google did not return an identity token. Try again.'
            setError(message)
            onError?.(message)
            return
          }
          setError('')
          try {
            const response = await apiRequest('/auth/google/', {
              method: 'POST',
              body: JSON.stringify({ id_token: credential }),
            })
            saveSession(response?.data, remember)
            onSignedIn()
          } catch (requestError) {
            const message = requestError.message || 'Google sign-in failed. Try again.'
            setError(message)
            onError?.(message)
          }
        },
      })
      google.accounts.id.renderButton(buttonRef.current, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: Math.max(220, Math.floor(buttonRef.current.getBoundingClientRect().width)) })
    }).catch((loadError) => {
      if (active) setError(loadError.message)
    })
    return () => { active = false }
  }, [clientId, remember, onError, onSignedIn])

  if (!clientId) return <p className="google-sign-in-unavailable">Google sign-in is unavailable until the web client ID is configured.</p>
  return <div className="google-sign-in">
    <div ref={buttonRef} />
    {error && <p className="field-error" role="alert">{error}</p>}
  </div>
}
