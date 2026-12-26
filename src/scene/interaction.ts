import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import { DEFS } from '../model/catalog'
import { faceRoom, indexItems, onFloor, onTop, onWall, settle, squareTo, topOf, transformOf, turnXZ, visibleWalls } from '../model/placement'
import { q4, TILES, WALL_H, type Item, type Quarter } from '../model/types'
import { firstTime } from '../model/storage'
import { camera, useStore } from '../store'
import { actors, calm, clampPan, orbit, parts, pointCamera, riseOf, stage, stopOrbit, world } from './director'

const ray = new Raycaster()
const ndc = new Vector2()
const plane = new Plane()
const hit = new Vector3()
const UP = new Vector3(0, 1, 0)

interface Point { x: number; y: number }

function castFrom(p: Point) {
  const { el, camera } = stage
  if (!el || !camera) return false
  const r = el.getBoundingClientRect()
  ndc.set(((p.x - r.left) / r.width) * 2 - 1, -((p.y - r.top) / r.height) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  return true
}

/** Screen position of a world point, in client pixels. */
function toScreen(x: number, y: number, z: number): Point {
  const { el, camera } = stage
  const r = el!.getBoundingClientRect()
  const v = new Vector3(x, y, z).project(camera!)
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }
}

function pickExact(p: Point): string | null {
  if (!castFrom(p)) return null
  const meshes = []
  for (const [id, part] of parts) {
    const a = actors.get(id)
    if (a && a.life >= 1 && riseOf(a) > 0.5) meshes.push(part.mesh)
  }
  // Rugs lie under everything, so they only win when nothing else is there.
  const hits = ray.intersectObjects(meshes, false)
  return (hits[0]?.object.userData.id as string) ?? null
}

/** Finds the item under a finger. Touches get some slack so mugs are easy to grab. */
export function pick(p: Point, slack: number): string | null {
  const direct = pickExact(p)
  const kind = (id: string | null) => id && DEFS[useStore.getState().room.items.find((i) => i.id === id)?.def ?? '']?.kind
  if (!slack || kind(direct) === 'small') return direct
  let near: string | null = null
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const id = pickExact({ x: p.x + Math.cos(a) * slack, y: p.y + Math.sin(a) * slack })
    if (!id) continue
    if (kind(id) === 'small' && !direct) return id
    near ??= id
  }
  return direct ?? near
}

/** Works out where an item would land for a pointer position. */
function aimAt(item: Item, p: Point, tap: boolean): { item: Item; valid: boolean } | null {
  if (!castFrom(p)) return null
  const { room } = useStore.getState()
  const { items, size } = room
  const def = DEFS[item.def]
  const half = TILES[size] / 2
  const others = items.filter((i) => i.id !== item.id)
  const byId = indexItems(others)

  const finish = (next: Item, reach: number) => {
    const ok = settle(next, items, size, reach)
    return ok ? { item: ok, valid: true } : { item: next, valid: false }
  }

  if (def.kind === 'wall') {
    let best: { k: Quarter; u: number; h: number; miss: number } | null = null
    for (const k of visibleWalls(room.view)) {
      const [nx, nz] = turnXZ(0, 1, k)
      plane.set(new Vector3(nx, 0, nz), half)
      if (!ray.ray.intersectPlane(plane, hit)) continue
      const [u] = turnXZ(hit.x, hit.z, q4(-k))
      const h = hit.y
      const miss = Math.max(0, Math.abs(u) - half) + Math.max(0, -h) + Math.max(0, h - WALL_H)
      if (!best || miss < best.miss - 0.001) best = { k, u, h, miss }
    }
    if (!best) return null
    if (best.h < 0.05 && tap && ray.ray.intersectPlane(plane.set(UP, 0), hit)) {
      // A tap on the floor hangs the piece on the wall straight behind, at its usual height.
      const behind = visibleWalls(room.view).map((k) => {
        const [u, d] = turnXZ(hit.x, hit.z, q4(-k))
        return { k, u, d }
      })
      const { k, u } = behind[0].d <= behind[1].d ? behind[0] : behind[1]
      return finish(onWall(item, k, u, def.hang ?? 3, size), 2)
    }
    return finish(onWall(item, best.k, best.u, best.h, size), tap ? 2 : 1)
  }

  if (def.kind === 'small') {
    let top: { parent: Item; lx: number; lz: number; d: number } | null = null
    const consider = (parent: Item, forgiving: boolean) => {
      const t = topOf(DEFS[parent.def])
      if (!t) return
      const at = transformOf(parent, byId, size)
      if (at.wall !== undefined && !visibleWalls(room.view).includes(at.wall)) return
      plane.set(UP, -(at.y + t.y))
      if (!ray.ray.intersectPlane(plane, hit)) return
      const [lx, lz] = turnXZ(hit.x - at.x, hit.z - at.z, q4(-at.r))
      const inside = Math.abs(lx - t.x) <= t.w / 2 + 0.12 && Math.abs(lz - t.z) <= t.d / 2 + 0.12
      const d = hit.distanceToSquared(ray.ray.origin)
      if ((inside || forgiving) && (!top || d < top.d)) top = { parent, lx, lz, d }
    }
    for (const o of others) consider(o, false)
    if (!top) {
      // Aiming at the front of a desk should still land on the desk.
      const under = pickExact(p)
      const parent = under && under !== item.id ? byId.get(under) : undefined
      if (parent) consider(parent, true)
    }
    const found = top as { parent: Item; lx: number; lz: number } | null
    if (found) {
      const r = item.on ? item.r : (0 as Quarter)
      const next = onTop(item, found.parent, found.lx, found.lz, r) ?? onTop(item, found.parent, found.lx, found.lz, q4(r + 1))
      if (next) return finish(next, tap ? 1.5 : 1)
    }
  }

  plane.set(UP, 0)
  if (!ray.ray.intersectPlane(plane, hit)) return null
  let r = item.r
  if (tap && def.kind !== 'rug') r = faceRoom(def, hit.x, hit.z, size, room.view, squareTo(world.yaw))
  else if (item.on) {
    const parent = byId.get(item.on)
    if (parent) r = q4(transformOf(parent, byId, size).r + item.r)
  }
  const whole = tap && def.kind === 'floor'
  const next = onFloor({ ...item, r }, hit.x, hit.z, size, whole ? 1 : 0.5)
  return finish(next, tap ? 1.5 : def.kind === 'floor' ? 0.5 : 0.75)
}

type Mode =
  | { type: 'none' }
  | { type: 'press'; id: string | null; from: Point; time: number }
  | { type: 'move'; id: string; offset: Point }
  | { type: 'place' }
  /** `across` and `along` are how much the finger has moved lately, sideways and up or down. */
  | { type: 'orbit'; from: Point; last: Point; time: number; across: number; along: number; leaning: boolean }
  | { type: 'pinch'; dist: number; zoom: number; mid: Point; panX: number; panY: number }

/** Up and down drift to ignore, in pixels, so a sideways spin stays level. */
const DRIFT = 14
/** Two taps on an empty spot within this many milliseconds straighten the view. */
const DOUBLE = 340
let lastTap = { x: 0, y: 0, time: 0 }

let mode: Mode = { type: 'none' }
const fingers = new Map<number, Point>()

const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

function hover(p: Point) {
  const { armed, setDrag, drag } = useStore.getState()
  if (!armed) return
  const at = aimAt(armed, p, true)
  if (!at) return
  const same = drag && drag.valid === at.valid && sameSpot(drag.item, at.item)
  if (!same) setDrag({ ...at, fresh: true })
}

const sameSpot = (a: Item, b: Item) => a.x === b.x && a.z === b.z && a.on === b.on && a.wall === b.wall && a.h === b.h && a.r === b.r

export function pointerDown(e: PointerEvent) {
  const p = { x: e.clientX, y: e.clientY }
  fingers.set(e.pointerId, p)
  stage.el?.setPointerCapture?.(e.pointerId)
  const s = useStore.getState()
  if (s.setup) return
  // Touching the room catches it mid-glide.
  stopOrbit()
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()]
    if (mode.type === 'move' || mode.type === 'place') s.setDrag(null)
    mode = { type: 'pinch', dist: gap(a, b), zoom: world.zoom, mid: midpoint(a, b), panX: world.panX, panY: world.panY }
    return
  }
  if (fingers.size > 2 || e.button > 0) return
  if (s.armed) {
    mode = { type: 'place' }
    hover(p)
  } else mode = { type: 'press', id: pick(p, e.pointerType === 'touch' ? 13 : 0), from: p, time: e.timeStamp }
  stage.wake()
}

export function pointerMove(e: PointerEvent) {
  const p = { x: e.clientX, y: e.clientY }
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p)
  const s = useStore.getState()
  if (s.setup) return
  switch (mode.type) {
    case 'none':
      if (e.pointerType === 'mouse') {
        hover(p)
        if (stage.el) stage.el.style.cursor = s.armed ? 'copy' : pick(p, 0) ? 'grab' : ''
      }
      return
    case 'place':
      hover(p)
      return
    case 'press': {
      if (gap(p, mode.from) < (e.pointerType === 'touch' ? 9 : 4)) return
      const pressed = mode.id
      const item = pressed ? s.room.items.find((i) => i.id === pressed) : undefined
      if (item) {
        const a = actors.get(item.id)!
        const base = toScreen(a.wx, a.wy, a.wz)
        mode = { type: 'move', id: item.id, offset: { x: base.x - mode.from.x, y: base.y - mode.from.y } }
        s.select(item.id)
        if (stage.el) stage.el.style.cursor = 'grabbing'
        pointerMove(e)
      } else {
        // Starts from where the finger went down, so a quick flick counts in full.
        mode = { type: 'orbit', from: mode.from, last: mode.from, time: mode.time, across: 0, along: 0, leaning: false }
        orbit.held = true
        if (stage.el) stage.el.style.cursor = 'grabbing'
        pointerMove(e)
      }
      return
    }
    case 'move': {
      const { id, offset } = mode
      const item = s.drag?.item ?? s.room.items.find((i) => i.id === id)
      if (!item) return
      const at = aimAt(item, { x: p.x + offset.x, y: p.y + offset.y }, false)
      if (at && !(s.drag && s.drag.valid === at.valid && sameSpot(s.drag.item, at.item))) s.setDrag({ ...at, fresh: false })
      return
    }
    case 'orbit': {
      // The front of the room stays under the finger, like a turntable.
      const radius = (world.tiles * Math.SQRT1_2) / unitsPerPixel()
      const [dx, dy] = [p.x - mode.last.x, p.y - mode.last.y]
      mode.across = mode.across * 0.85 + Math.abs(dx)
      mode.along = mode.along * 0.85 + Math.abs(dy)
      if (Math.abs(p.y - mode.from.y) > DRIFT && mode.along > mode.across * 0.6) mode.leaning = true
      const by = -dx / radius
      const lean = mode.leaning ? dy / radius : 0
      pointCamera(world.yaw + by, world.tilt + lean)
      const dt = Math.max(4, e.timeStamp - mode.time) / 1000
      // Speed over roughly the last few hundredths of a second.
      const fresh = 1 - Math.exp(-dt / 0.035)
      orbit.spin += (by / dt - orbit.spin) * fresh
      orbit.lean += (lean / dt - orbit.lean) * fresh
      orbit.at = performance.now()
      mode.last = p
      mode.time = e.timeStamp
      stage.wake()
      return
    }
    case 'pinch': {
      if (fingers.size < 2) return
      const [a, b] = [...fingers.values()]
      zoomTo(mode.zoom * (gap(a, b) / Math.max(20, mode.dist)))
      const m = midpoint(a, b)
      const perPx = unitsPerPixel()
      world.panX = mode.panX - (m.x - mode.mid.x) * perPx
      world.panY = mode.panY + (m.y - mode.mid.y) * perPx
      clampPan()
      stage.wake()
      return
    }
  }
}

export function pointerUp(e: PointerEvent) {
  const known = fingers.delete(e.pointerId)
  if (!known) return
  const s = useStore.getState()
  const was = mode
  if (fingers.size === 0) mode = { type: 'none' }
  if (stage.el) stage.el.style.cursor = ''
  const cancelled = e.type === 'pointercancel'
  switch (was.type) {
    case 'press':
      if (cancelled || fingers.size > 0) break
      s.select(was.id)
      if (was.id) break
      if (e.timeStamp - lastTap.time < DOUBLE && gap(was.from, lastTap) < 28) {
        camera.home()
        lastTap.time = 0
      } else lastTap = { ...was.from, time: e.timeStamp }
      break
    case 'place':
    case 'move':
      if (cancelled) s.setDrag(null)
      else s.drop()
      break
    case 'orbit': {
      // Let go while moving and it glides on. Stop first and it stays exactly there.
      const still = calm || cancelled || e.timeStamp - was.time > 90
      const [spin, lean] = still ? [0, 0] : [orbit.spin, orbit.lean]
      stopOrbit()
      orbit.spin = Math.max(-9, Math.min(9, spin))
      orbit.lean = Math.max(-3, Math.min(3, lean))
      stage.wake()
      if (firstTime('ordna.hint.spin')) s.say(`Double ${e.pointerType === 'touch' ? 'tap' : 'click'} an empty spot to straighten up`)
      break
    }
  }
}

const unitsPerPixel = () => {
  const c = stage.camera
  return c && stage.el ? (c.right - c.left) / stage.el.clientWidth : 0.02
}

function zoomTo(z: number) {
  world.zoom = Math.min(2.6, Math.max(1, z))
}

export function wheel(e: WheelEvent) {
  e.preventDefault()
  zoomTo(world.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)))
  clampPan()
  stage.wake()
}

/** Lets a card be pulled straight out of the tray and into the room. */
export function carryFromTray(defId: string, e: PointerEvent) {
  const s = useStore.getState()
  if (s.armed?.def !== defId) s.arm(defId)
  mode = { type: 'place' }
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return
    if (overRoom(ev)) hover({ x: ev.clientX, y: ev.clientY - (ev.pointerType === 'touch' ? 36 : 0) })
    else if (useStore.getState().drag) useStore.getState().setDrag(null)
  }
  const end = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    mode = { type: 'none' }
    const st = useStore.getState()
    if (ev.type === 'pointerup' && st.drag) st.drop()
    else st.setDrag(null)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

const overRoom = (e: PointerEvent) => {
  const tray = document.querySelector('[data-tray]')?.getBoundingClientRect()
  return !tray || e.clientY < tray.top
}
