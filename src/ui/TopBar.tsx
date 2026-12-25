import { useStore } from '../store'
import { PictureIcon, RoomsIcon, UndoIcon } from './icons'

export function TopBar() {
  const { undo, setOverlay, save } = useStore.getState()
  const canUndo = useStore((s) => s.history.length > 0)
  return (
    <header className="topbar">
      <div className="topbar-side">
        <button className="round" onClick={() => setOverlay('gallery')} aria-label="Your rooms"><RoomsIcon /></button>
        <button className="round" onClick={undo} disabled={!canUndo} aria-label="Undo"><UndoIcon /></button>
      </div>
      <NightSwitch />
      <div className="topbar-side end">
        <button className="round" onClick={() => setOverlay('picture')} aria-label="Take a picture"><PictureIcon /></button>
        <button className="primary compact" onClick={() => save()}>Save</button>
      </div>
    </header>
  )
}

function NightSwitch() {
  const night = useStore((s) => s.room.night)
  const setNight = useStore((s) => s.setNight)
  return (
    <button className="night" role="switch" aria-checked={night} aria-label="Night" onClick={() => setNight(!night)}>
      <i className="night-sky" />
      <i className="night-star a" /><i className="night-star b" /><i className="night-star c" />
      <i className="night-knob"><i /></i>
    </button>
  )
}
