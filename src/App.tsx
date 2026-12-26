import { Component, useEffect, useState, type ReactNode } from 'react'
import { Stage } from './scene/Stage'
import { camera, useStore } from './store'
import { ActionRow } from './ui/ActionRow'
import { Gallery } from './ui/Gallery'
import { Picture } from './ui/Picture'
import { Setup } from './ui/Setup'
import { Toasts } from './ui/Toasts'
import { TopBar } from './ui/TopBar'
import { Tray } from './ui/Tray'

export function App() {
  const setup = useStore((s) => !!s.setup)
  const overlay = useStore((s) => s.overlay)
  useTheme()
  useKeys()
  return (
    <NeedsGraphics>
      <Stage />
      <div className="ui" inert={!!overlay}>
        <Fade show={!setup}><TopBar /></Fade>
        <Fade show={!setup}><ActionRow /></Fade>
        {setup ? <Setup /> : <Tray />}
      </div>
      <Fade show={overlay === 'gallery'}><Gallery /></Fade>
      <Fade show={overlay === 'picture'}><Picture /></Fade>
      <Toasts />
    </NeedsGraphics>
  )
}

/** Without WebGL there is no room to show, so say that plainly instead of a blank page. */
class NeedsGraphics extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="sorry">
        <h1>Ordna can’t draw here</h1>
        <p>This browser has 3D graphics turned off. Try another browser, or reload the page.</p>
        <button className="primary" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
}

/** Keeps children around long enough to ease out. */
function Fade({ show, children }: { show: boolean; children: ReactNode }) {
  const [kept, setKept] = useState(show)
  useEffect(() => {
    if (show) return setKept(true)
    const t = setTimeout(() => setKept(false), 380)
    return () => clearTimeout(t)
  }, [show])
  if (!show && !kept) return null
  return <div className="fade" data-show={show} inert={!show}>{children}</div>
}

function useTheme() {
  const theme = useStore((s) => s.theme)
  const night = useStore((s) => s.room.night)
  const overlay = useStore((s) => s.overlay === 'gallery')
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && media.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      // Over a night room the controls go dark too, whatever the theme.
      document.documentElement.toggleAttribute('data-night', night && !overlay)
      const bar = overlay ? (dark ? '#1e1d18' : '#e8e2d6') : night ? '#131416' : '#d8d0c2'
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', bar)
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme, night, overlay])
}

function useKeys() {
  useEffect(() => {
    const steps: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const [spin, lean] = [Math.PI / 12, Math.PI / 24]
    const orbits: Record<string, [number, number]> = { q: [-spin, 0], e: [spin, 0], w: [0, lean], s: [0, -lean] }
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState()
      if (e.key === 'Escape') {
        if (s.overlay) return s.setOverlay(null)
        if (s.armed) return s.disarm()
        return s.select(null)
      }
      if (s.overlay || s.setup || (e.target as HTMLElement).matches?.('input')) return
      const key = e.key.toLowerCase()
      if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault()
        return s.undo()
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const inRadio = (e.target as HTMLElement).closest?.('[role=tablist], .cards')
      if (steps[e.key] && s.selected && !inRadio) {
        e.preventDefault()
        s.nudge(...steps[e.key])
      } else if (key === 'r') s.rotate()
      else if (e.key === 'Delete' || e.key === 'Backspace') s.remove()
      else if (key === 'n') s.setNight(!s.room.night)
      else if (orbits[key]) camera.orbit(...orbits[key])
      else if (key === '0') camera.home()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
