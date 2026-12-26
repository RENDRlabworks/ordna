import type { CSSProperties } from 'react'
import { DEFS } from '../model/catalog'
import { camera, useStore } from '../store'
import { ChevronLeft, ChevronRight, CloseIcon, RotateIcon, TrashIcon } from './icons'

/** The strip above the tray: turn the room, and whatever the piece in hand needs. */
export function ActionRow() {
  const armed = useStore((s) => s.armed)
  const selected = useStore((s) => s.selected)
  const trayOpen = useStore((s) => s.trayOpen)
  return (
    <div className="actions" data-tucked={!trayOpen}>
      <button className="turn" onClick={() => camera.orbit(-Math.PI / 2)} aria-label="Turn the room left"><ChevronLeft size={20} /></button>
      <div className="actions-mid">
        {armed ? <Hint def={armed.def} /> : selected ? <ItemBar key={selected} id={selected} /> : null}
      </div>
      <button className="turn" onClick={() => camera.orbit(Math.PI / 2)} aria-label="Turn the room right"><ChevronRight size={20} /></button>
    </div>
  )
}

function Hint({ def }: { def: string }) {
  const disarm = useStore((s) => s.disarm)
  const kind = DEFS[def].kind
  const text = kind === 'wall' ? 'Tap a wall to hang it' : kind === 'small' ? 'Tap a tabletop or tile' : 'Tap a tile to place it'
  return (
    <div className="pill hint" role="status">
      <span>{text}</span>
      <button className="ghost" onClick={disarm} aria-label="Cancel"><CloseIcon size={18} /></button>
    </div>
  )
}

function ItemBar({ id }: { id: string }) {
  const item = useStore((s) => s.room.items.find((i) => i.id === id))
  const { rotate, recolor, remove } = useStore.getState()
  if (!item) return null
  const def = DEFS[item.def]
  return (
    <div className="pill itembar" role="toolbar" aria-label={def.name}>
      <div className="dots" role="radiogroup" aria-label="Colour">
        {def.variants.map((v, i) => (
          <button
            key={i} role="radio" aria-checked={item.v === i} aria-label={v.name} className="dot"
            style={{ '--a': v.a, '--b': v.b === v.a ? v.c : v.b } as CSSProperties}
            onClick={() => item.v !== i && recolor(i)}
          ><i /></button>
        ))}
      </div>
      <i className="bar-split" />
      <button className="ghost" onClick={rotate} aria-label={def.kind === 'wall' ? 'Move to the other wall' : 'Rotate'}><RotateIcon size={20} /></button>
      <button className="ghost quiet" onClick={remove} aria-label="Delete"><TrashIcon size={20} /></button>
    </div>
  )
}
