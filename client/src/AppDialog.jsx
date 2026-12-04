import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { subscribeAppDialogs } from './appDialogBus'
import './AppDialog.css'

function ToneIcon({ tone }) {
  if (tone === 'success') return <CheckCircle2 size={18} aria-hidden="true" />
  if (tone === 'error' || tone === 'danger' || tone === 'warning') return <AlertCircle size={18} aria-hidden="true" />
  return <Info size={18} aria-hidden="true" />
}

export default function AppDialogHost() {
  const [toasts, setToasts] = useState([])
  const [confirmQueue, setConfirmQueue] = useState([])

  useEffect(() => subscribeAppDialogs((event) => {
    if (event.type === 'toast') {
      setToasts((current) => [...current, event])
      if (event.duration > 0) {
        window.setTimeout(() => {
          setToasts((current) => current.filter((item) => item.id !== event.id))
        }, event.duration)
      }
    } else if (event.type === 'confirm') {
      setConfirmQueue((current) => [...current, event])
    }
  }), [])

  const activeConfirm = confirmQueue[0] || null

  function closeConfirm(result) {
    if (!activeConfirm) return
    activeConfirm.resolve(result)
    setConfirmQueue((current) => current.slice(1))
  }

  useEffect(() => {
    if (!activeConfirm) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeConfirm(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <>
      {toasts.length > 0 && (
        <aside className="app-notify-stack" aria-label="App notifications">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`app-notify-box app-notify-${toast.tone}`}
              role={toast.tone === 'error' || toast.tone === 'warning' ? 'alert' : 'status'}
            >
              <div className="app-notify-icon"><ToneIcon tone={toast.tone} /></div>
              <div className="app-notify-content">
                {toast.title && <strong className="app-notify-title">{toast.title}</strong>}
                <p className="app-notify-message">{toast.message}</p>
              </div>
              <button
                type="button"
                className="app-notify-close"
                aria-label="Dismiss notification"
                onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </aside>
      )}

      {activeConfirm && (
        <div className="app-confirm-overlay" onClick={() => closeConfirm(false)}>
          <section
            className="app-confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="app-confirm-title"
            aria-describedby="app-confirm-message"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={`app-confirm-badge app-confirm-${activeConfirm.tone}`}>
              <ToneIcon tone={activeConfirm.tone} />
            </div>
            <h2 id="app-confirm-title" className="app-confirm-title">{activeConfirm.title}</h2>
            <p id="app-confirm-message" className="app-confirm-message">{activeConfirm.message}</p>
            <div className="app-confirm-actions">
              <button type="button" className="app-confirm-cancel" onClick={() => closeConfirm(false)}>
                {activeConfirm.cancelLabel}
              </button>
              <button
                type="button"
                className={`app-confirm-submit app-confirm-submit-${activeConfirm.tone}`}
                onClick={() => closeConfirm(true)}
                autoFocus
              >
                {activeConfirm.confirmLabel}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
