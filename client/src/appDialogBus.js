const listeners = new Set()
let nextToastId = 1

export function subscribeAppDialogs(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function emit(event) {
  listeners.forEach((listener) => listener(event))
}

export function appNotify(message, { title = 'Notification', tone = 'info', duration = 4500 } = {}) {
  if (!message) return
  emit({ type: 'toast', id: nextToastId++, title, message: String(message), tone, duration })
}

export function appConfirm(
  message,
  { title = 'Please confirm', confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'danger' } = {},
) {
  return new Promise((resolve) => {
    emit({
      type: 'confirm',
      title,
      message: String(message),
      confirmLabel,
      cancelLabel,
      tone,
      resolve,
    })
  })
}
