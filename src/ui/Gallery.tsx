import { useState } from 'react'
import type { ThemeChoice } from '../model/storage'
import type { SavedRoom } from '../model/types'
import { useStore } from '../store'
import { AutoIcon, CloseIcon, MoonIcon, PencilIcon, PlusIcon, SunIcon, TrashIcon } from './icons'

export function Gallery() {
  const rooms = useStore((s) => s.rooms)
  const { setOverlay, beginSetup } = useStore.getState()
  return (
    <div className="gallery" role="dialog" aria-modal="true" aria-label="Your rooms">
      <div className="gallery-in">
        <header>
          <h1>Your rooms</h1>
          <ThemePicker />
          <button className="round" onClick={() => setOverlay(null)} aria-label="Back to the room"><CloseIcon /></button>
        </header>
        <div className="rooms">
          <button className="room-new" onClick={beginSetup}><span><PlusIcon size={26} /></span>New room</button>
          {rooms.map((r) => <RoomCard key={r.id} room={r} />)}
        </div>
        {!rooms.length && <p className="empty">Tap Save while you decorate and your room will wait for you here.</p>}
      </div>
    </div>
  )
}

const when = (t: number) => {
  const d = new Date(t)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return 'Today'
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
}

function RoomCard({ room }: { room: SavedRoom }) {
  const [editing, setEditing] = useState(false)
  const { open, rename, deleteRoom } = useStore.getState()
  return (
    <article className="room">
      <button className="room-pic" onClick={() => open(room.id)} aria-label={`Open ${room.name}`}>
        {room.thumb && <img src={room.thumb} alt="" />}
      </button>
      <div className="room-row">
        {editing ? (
          <input
            autoFocus defaultValue={room.name} maxLength={40} aria-label="Room name"
            onFocus={(e) => e.target.select()}
            onBlur={(e) => { rename(room.id, e.target.value); setEditing(false) }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') { e.stopPropagation(); setEditing(false) }
            }}
          />
        ) : (
          <button className="room-name" onClick={() => setEditing(true)} aria-label={`Rename ${room.name}`}>
            <strong>{room.name}<PencilIcon size={15} /></strong>
            <small>{when(room.updatedAt)}</small>
          </button>
        )}
        <button className="ghost" onClick={() => deleteRoom(room.id)} aria-label={`Delete ${room.name}`}><TrashIcon size={19} /></button>
      </div>
    </article>
  )
}

const THEMES: { id: ThemeChoice; name: string; Icon: typeof SunIcon }[] = [
  { id: 'light', name: 'Light menus', Icon: SunIcon },
  { id: 'auto', name: 'Match device', Icon: AutoIcon },
  { id: 'dark', name: 'Dark menus', Icon: MoonIcon },
]

function ThemePicker() {
  const theme = useStore((s) => s.theme)
  const setTheme = useStore((s) => s.setTheme)
  return (
    <div className="segment icons" role="radiogroup" aria-label="Menu colours">
      {THEMES.map(({ id, name, Icon }) => (
        <button key={id} role="radio" aria-checked={theme === id} aria-label={name} onClick={() => setTheme(id)}><Icon size={19} /></button>
      ))}
    </div>
  )
}
