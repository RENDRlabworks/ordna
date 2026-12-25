import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

if (import.meta.env.DEV) {
  // Handle for scripted checks against the dev server. Stripped from builds.
  void Promise.all([import('./store'), import('./scene/director'), import('./scene/snapshot'), import('./model/catalog'), import('./ui/thumbs'), import('./model/finishes')]).then(([a, b, c, d, e, f]) =>
    Object.assign(window, { ordna: { ...a, ...b, ...c, ...d, ...e, ...f } }),
  )
}

createRoot(document.getElementById('root')!).render(<App />)
