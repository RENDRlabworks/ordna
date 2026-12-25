import { useEffect } from 'react'
import { useStore } from '../store'

export function Toasts() {
  const toast = useStore((s) => s.toast)
  const clear = useStore((s) => s.clearToast)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => clear(toast.id), toast.undo ? 5200 : 2600)
    return () => clearTimeout(t)
  }, [toast, clear])
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toast && (
        <div className="toast" key={toast.id}>
          {toast.text}
          {toast.undo && <button onClick={() => { toast.undo!(); clear(toast.id) }}>Undo</button>}
        </div>
      )}
    </div>
  )
}
