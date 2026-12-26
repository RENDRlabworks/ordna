import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { CATALOG, type ItemDef } from '../model/catalog'
import { FLOORS, WALLS, type Finish } from '../model/finishes'
import { SIZES } from '../model/starters'
import { insets, stage } from '../scene/director'
import { carryFromTray } from '../scene/interaction'
import { useStore, type TrayTab } from '../store'
import { ChevronDown, ChevronUp } from './icons'
import { finishKey, itemKey, peekThumb, requestFinish, requestItem } from './thumbs'

const TABS: { id: TrayTab; name: string }[] = [
  { id: 'paint', name: 'Room' },
  { id: 'floor', name: 'Floor' },
  { id: 'seating', name: 'Seating' },
  { id: 'beds', name: 'Beds' },
  { id: 'tables', name: 'Tables' },
  { id: 'storage', name: 'Storage' },
  { id: 'lights', name: 'Lighting' },
  { id: 'wall', name: 'Wall' },
  { id: 'plants', name: 'Plants' },
  { id: 'kitchen', name: 'Kitchen' },
  { id: 'small', name: 'Objects' },
]

/** Reports how much of the screen a bottom panel covers, so the room is framed above it. */
export function useInset(key: 'bottom' | 'tucked', extra: number) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      insets[key] = el.offsetHeight + extra
      document.documentElement.style.setProperty('--panel-h', `${el.offsetHeight}px`)
      stage.wake()
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [key, extra])
  return ref
}

export function Tray() {
  const open = useStore((s) => s.trayOpen)
  const tab = useStore((s) => s.tab)
  const busy = useStore((s) => !!s.selected || !!s.armed)
  const { setTab, setTray } = useStore.getState()
  const ref = useInset('bottom', 74)
  const cards = useRef<HTMLDivElement>(null)
  const tabs = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (cards.current) cards.current.scrollLeft = 0
    const el = tabs.current?.querySelector<HTMLElement>('[aria-selected=true]')
    if (el && tabs.current) tabs.current.scrollTo({ left: el.offsetLeft - (tabs.current.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' })
  }, [tab])

  return (
    <>
      <div className="tray" data-tray data-open={open} ref={ref} inert={!open}>
        <div className="tray-head">
          <div className="tabs" role="tablist" ref={tabs} aria-label="Catalogue">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.name}</button>
            ))}
          </div>
          <button className="tray-hide" onClick={() => setTray(false)} aria-label="Hide the tray"><ChevronDown size={18} /></button>
        </div>
        <div className="cards" ref={cards} role="tabpanel" key={tab}>
          <Cards tab={tab} />
        </div>
      </div>
      <button className="untuck" data-open={!open && !busy} inert={open || busy} onClick={() => setTray(true)}>
        <ChevronUp size={18} /> Decorate
      </button>
    </>
  )
}

function Cards({ tab }: { tab: TrayTab }) {
  if (tab === 'paint') return <><SizeCards /><i className="split" /><FinishCards kind="wall" /></>
  if (tab === 'floor') return <><FinishCards kind="floor" /><i className="split" />{list('rugs')}</>
  return <>{list(tab)}</>
}

const list = (cat: ItemDef['cat']) => CATALOG.filter((d) => d.cat === cat).map((d) => <ItemCard key={d.id} def={d} />)

function ItemCard({ def }: { def: ItemDef }) {
  const armed = useStore((s) => s.armed?.def === def.id)
  const arm = useStore((s) => s.arm)
  const [thumb, setThumb] = useState(() => peekThumb(itemKey(def.id)))
  const press = useRef<{ x: number; y: number } | null>(null)
  const carried = useRef(false)

  useEffect(() => {
    let live = true
    requestItem(def.id, 0, (url) => live && setThumb(url))
    return () => { live = false }
  }, [def.id])

  const move = (e: ReactPointerEvent) => {
    if (!press.current) return
    const [dx, dy] = [e.clientX - press.current.x, e.clientY - press.current.y]
    if (dy < -14 && -dy > Math.abs(dx) * 1.2) {
      press.current = null
      carried.current = true
      ;(e.target as Element).releasePointerCapture?.(e.pointerId)
      carryFromTray(def.id, e.nativeEvent)
    }
  }
  return (
    <button
      className="card" aria-pressed={armed}
      onPointerDown={(e) => { press.current = { x: e.clientX, y: e.clientY }; carried.current = false }}
      onPointerMove={move}
      onPointerUp={() => { press.current = null }}
      onPointerCancel={() => { press.current = null }}
      onClick={() => { if (!carried.current) arm(def.id); carried.current = false }}
    >
      <span className="card-pic">{thumb && <img src={thumb} alt="" draggable={false} />}</span>
      <span className="card-name">{def.name}</span>
    </button>
  )
}

function Pick({ name, on, onClick, children }: { name: string; on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button className="card" aria-pressed={on} onClick={onClick}>
      <span className="card-pic">{children}</span>
      <span className="card-name">{name}</span>
    </button>
  )
}

function FinishCards({ kind }: { kind: 'wall' | 'floor' }) {
  const current = useStore((s) => s.room[kind])
  const setFinish = useStore((s) => s.setFinish)
  return (kind === 'wall' ? WALLS : FLOORS).map((f) => (
    <Pick key={f.id} name={f.name} on={current === f.id} onClick={() => setFinish(kind, f.id)}><Swatch finish={f} /></Pick>
  ))
}

/** Starts as the plain colour, then shows the real material once it has been rendered. */
function Swatch({ finish }: { finish: Finish }) {
  const [url, setUrl] = useState(() => peekThumb(finishKey(finish)))
  useEffect(() => {
    let live = true
    requestFinish(finish, (u) => live && setUrl(u))
    return () => { live = false }
  }, [finish])
  return <span className="swatch" style={{ backgroundColor: finish.base, backgroundImage: url && `url(${url})` }} />
}

function SizeCards() {
  const size = useStore((s) => s.room.size)
  const setSize = useStore((s) => s.setSize)
  return SIZES.map((s) => (
    <Pick key={s.id} name={s.name} on={size === s.id} onClick={() => setSize(s.id)}><SizeGlyph size={s.id} /></Pick>
  ))
}

/** A line drawing of the cutaway, at the scale it stands for. */
export function SizeGlyph({ size }: { size: 's' | 'm' | 'l' }) {
  const k = { s: 0.62, m: 0.8, l: 1 }[size]
  return (
    <svg viewBox="-50 -50 100 100" className="size-glyph" aria-hidden="true">
      <g transform={`translate(0 ${6 * k}) scale(${k})`}>
        <path d="M0-38 40-18v26L0-12Z" />
        <path d="M0-38-40-18v26L0-12Z" />
        <path d="M0-12 40 8 0 28-40 8Z" className="g-floor" />
      </g>
    </svg>
  )
}
