import { ROOM_TYPES, SIZES } from '../model/starters'
import { useStore } from '../store'
import { CloseIcon, TypeIcons } from './icons'
import { useInset } from './Tray'

/** Choosing a new room. The real room behind the panel changes with every tap. */
export function Setup() {
  const type = useStore((s) => s.room.type)
  const size = useStore((s) => s.room.size)
  const canCancel = useStore((s) => !!s.setup?.previous)
  const { previewSetup, finishSetup, cancelSetup } = useStore.getState()
  const ref = useInset('bottom', 20)
  return (
    <section className="setup" ref={ref} aria-label="New room">
      <div className="setup-head">
        <h1>{canCancel ? 'New room' : 'Let’s make a room'}</h1>
        {canCancel && <button className="round flat" onClick={cancelSetup} aria-label="Cancel"><CloseIcon /></button>}
      </div>
      <div className="types" role="radiogroup" aria-label="Room type">
        {ROOM_TYPES.map((t) => {
          const Icon = TypeIcons[t.id]
          return (
            <button key={t.id} role="radio" aria-checked={type === t.id} onClick={() => type !== t.id && previewSetup(t.id, size)}>
              <Icon size={26} />
              {t.name}
            </button>
          )
        })}
      </div>
      <div className="segment" role="radiogroup" aria-label="Room size">
        {SIZES.map((s) => (
          <button key={s.id} role="radio" aria-checked={size === s.id} onClick={() => size !== s.id && previewSetup(type, s.id)}>{s.name}</button>
        ))}
      </div>
      <button className="primary wide" onClick={finishSetup}>Start decorating</button>
    </section>
  )
}
