import { DEFS, type ItemDef, type Top } from './catalog'
import { homeYaw, q4, TILES, WALL_H, type Item, type Quarter, type RoomSize } from './types'

const EPS = 0.02
/** Wall items thinner than this can hang behind tall furniture. */
const THIN = 0.36
const WALL_FLOOR_GAP = 0.5
const WALL_TOP_GAP = 0.2

export interface Transform {
  x: number
  y: number
  z: number
  r: Quarter
  /** The wall this item ultimately hangs from, if any. */
  wall?: Quarter
}

export interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
  z0: number
  z1: number
}

export type ById = Map<string, Item>
export const indexItems = (items: Item[]): ById => new Map(items.map((i) => [i.id, i]))

/** Rotates a local offset by quarter turns, matching three's rotation.y. */
export function turnXZ(x: number, z: number, r: Quarter): [number, number] {
  switch (r) {
    case 0: return [x, z]
    case 1: return [z, -x]
    case 2: return [-x, -z]
    case 3: return [-z, x]
  }
}

export function topOf(def: ItemDef): Top | undefined {
  return def.tops?.[0]
}

export function transformOf(item: Item, byId: ById, size: RoomSize): Transform {
  if (item.wall !== undefined) {
    const [x, z] = turnXZ(item.x, -TILES[size] / 2, item.wall)
    return { x, z, y: item.h ?? 3, r: item.wall, wall: item.wall }
  }
  const parent = item.on ? byId.get(item.on) : undefined
  if (!parent) return { x: item.x, y: 0, z: item.z, r: item.r }
  const p = transformOf(parent, byId, size)
  const top = topOf(DEFS[parent.def])
  const [dx, dz] = turnXZ(item.x, item.z, p.r)
  return { x: p.x + dx, y: p.y + (top?.y ?? 0), z: p.z + dz, r: q4(p.r + item.r), wall: p.wall }
}

/** Footprint after rotation. */
export function span(def: ItemDef, r: Quarter): [number, number] {
  return r % 2 ? [def.size[1], def.size[0]] : [def.size[0], def.size[1]]
}

export function boxOf(item: Item, byId: ById, size: RoomSize): Box {
  const def = DEFS[item.def]
  const t = transformOf(item, byId, size)
  if (def.kind === 'wall') {
    const depth = def.depth ?? 0.2
    const [w, h] = def.size
    const [cx, cz] = turnXZ(0, depth / 2, t.r)
    const [sw, sd] = t.r % 2 ? [depth, w] : [w, depth]
    return { x0: t.x + cx - sw / 2, x1: t.x + cx + sw / 2, z0: t.z + cz - sd / 2, z1: t.z + cz + sd / 2, y0: t.y - h / 2, y1: t.y + h / 2 }
  }
  const [w, d] = span(def, t.r)
  return { x0: t.x - w / 2, x1: t.x + w / 2, z0: t.z - d / 2, z1: t.z + d / 2, y0: t.y, y1: t.y + def.height }
}

const overlap = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 - EPS && b0 < a1 - EPS

function collides(a: Item, b: Item, byId: ById, size: RoomSize) {
  const [da, db] = [DEFS[a.def], DEFS[b.def]]
  if ((da.kind === 'rug') !== (db.kind === 'rug')) return false
  if (a.on || b.on) {
    if (a.on !== b.on) return false
  }
  const [wa, wb] = [da.kind === 'wall', db.kind === 'wall']
  if (wa !== wb && ((wa ? da : db).depth ?? 0) < THIN) return false
  const [p, q] = [boxOf(a, byId, size), boxOf(b, byId, size)]
  if (!overlap(p.x0, p.x1, q.x0, q.x1) || !overlap(p.z0, p.z1, q.z0, q.z1)) return false
  return wa || wb ? overlap(p.y0, p.y1, q.y0, q.y1) : true
}

export function inBounds(item: Item, byId: ById, size: RoomSize) {
  const def = DEFS[item.def]
  const half = TILES[size] / 2 + EPS
  if (def.kind === 'wall') {
    const h = item.h ?? 3
    return Math.abs(item.x) + def.size[0] / 2 <= half && h - def.size[1] / 2 >= WALL_FLOOR_GAP - EPS && h + def.size[1] / 2 <= WALL_H - WALL_TOP_GAP + EPS
  }
  if (item.on) {
    const parent = byId.get(item.on)
    const top = parent && topOf(DEFS[parent.def])
    if (!top) return false
    const [w, d] = span(def, item.r)
    return (
      item.x - w / 2 >= top.x - top.w / 2 - EPS && item.x + w / 2 <= top.x + top.w / 2 + EPS &&
      item.z - d / 2 >= top.z - top.d / 2 - EPS && item.z + d / 2 <= top.z + top.d / 2 + EPS
    )
  }
  const [w, d] = span(def, item.r)
  return Math.abs(item.x) + w / 2 <= half && Math.abs(item.z) + d / 2 <= half
}

export function canPlace(item: Item, items: Item[], size: RoomSize) {
  const others = items.filter((i) => i.id !== item.id && i.on !== item.id)
  const byId = indexItems([...others, item])
  return inBounds(item, byId, size) && others.every((o) => !collides(item, o, byId, size))
}

/** Aligns a centre so that the item's edges land on the grid, clamped to the range. */
export function snap(centre: number, width: number, step: number, min: number, max: number) {
  const lo = min + width / 2
  const hi = max - width / 2
  if (hi < lo) return (min + max) / 2
  return Math.min(hi, Math.max(lo, lo + Math.round((centre - lo) / step) * step))
}

export function onFloor(item: Item, x: number, z: number, size: RoomSize, step = 0.5): Item {
  const def = DEFS[item.def]
  const half = TILES[size] / 2
  const [w, d] = span(def, item.r)
  return { id: item.id, def: item.def, v: item.v, r: item.r, x: snap(x, w, step, -half, half), z: snap(z, d, step, -half, half) }
}

/** Places a small item on a parent's top. Local coordinates. Null when it is too big to fit. */
export function onTop(item: Item, parent: Item, lx: number, lz: number, r: Quarter): Item | null {
  const def = DEFS[item.def]
  const top = topOf(DEFS[parent.def])
  if (!top || def.kind !== 'small') return null
  const [w, d] = span(def, r)
  if (w > top.w + EPS || d > top.d + EPS) return null
  return {
    id: item.id, def: item.def, v: item.v, r, on: parent.id,
    x: snap(lx, w, 0.5, top.x - top.w / 2, top.x + top.w / 2),
    z: snap(lz, d, 0.5, top.z - top.d / 2, top.z + top.d / 2),
  }
}

export function onWall(item: Item, wall: Quarter, u: number, h: number, size: RoomSize): Item {
  const def = DEFS[item.def]
  const half = TILES[size] / 2
  return {
    id: item.id, def: item.def, v: item.v, r: 0, z: 0, wall,
    x: snap(u, def.size[0], 0.5, -half, half),
    h: snap(h, def.size[1], 0.25, WALL_FLOOR_GAP, WALL_H - WALL_TOP_GAP),
  }
}

/** The closest free spot to the requested one, or null if nothing is free within reach. */
export function settle(item: Item, items: Item[], size: RoomSize, reach: number): Item | null {
  if (canPlace(item, items, size)) return item
  const step = 0.5
  const n = Math.round(reach / step)
  const tries: { d: number; a: number; b: number }[] = []
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
    const d = Math.hypot(a, b) * step
    if (d > 0 && d <= reach + EPS) tries.push({ d, a: a * step, b: b * step })
  }
  tries.sort((p, q) => p.d - q.d)
  for (const t of tries) {
    const c = item.wall !== undefined ? { ...item, x: item.x + t.a, h: (item.h ?? 3) + t.b } : { ...item, x: item.x + t.a, z: item.z + t.b }
    if (canPlace(c, items, size)) return c
  }
  return null
}

/** Turns an item a quarter, shifting it to the nearest free spot if its new footprint needs it. */
export function rotated(item: Item, items: Item[], size: RoomSize): Item | null {
  for (let i = 1; i <= 3; i++) {
    const r = q4(item.r + i)
    let next: Item | null
    if (item.on) {
      const parent = items.find((p) => p.id === item.on)
      next = parent ? onTop({ ...item, r }, parent, item.x, item.z, r) : null
    } else next = onFloor({ ...item, r }, item.x, item.z, size)
    const ok = next && settle(next, items, size, 1.5)
    if (ok) return ok
  }
  return null
}

const QUARTER = Math.PI / 2

/**
 * Which corner is at the back for a camera angle. It holds on to the current
 * one for a few degrees past a wall, so resting side-on never flickers.
 */
export function viewAt(yaw: number, now?: Quarter): Quarter {
  if (now !== undefined) {
    const off = yaw - homeYaw(now)
    if (Math.abs(off - Math.round(off / (Math.PI * 2)) * Math.PI * 2) <= QUARTER / 2 + 0.06) return now
  }
  return q4(Math.floor(yaw / QUARTER))
}

/** The wall the camera looks at most squarely. A corner view counts as its left wall. */
export const squareTo = (yaw: number): Quarter => q4(Math.round((yaw - 0.02) / QUARTER))

/** Which walls the camera can see. */
export const visibleWalls = (view: Quarter): [Quarter, Quarter] => [view, q4(view + 1)]

/** New furniture near a visible wall turns its back to it, otherwise it faces the camera. */
export function faceRoom(def: ItemDef, x: number, z: number, size: RoomSize, view: Quarter, front = view): Quarter {
  const half = TILES[size] / 2
  const dist = (k: Quarter) => {
    const [nx, nz] = turnXZ(0, 1, k)
    return half + nx * x + nz * z
  }
  const walls = visibleWalls(view)
  const [a, b] = walls.map(dist)
  const near = Math.min(a, b)
  if (near < def.size[1] / 2 + 1) return a <= b ? walls[0] : walls[1]
  return front
}

export function withChildren(id: string, items: Item[]): Set<string> {
  const out = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const i of items) if (i.on && out.has(i.on) && !out.has(i.id)) { out.add(i.id); grew = true }
  }
  return out
}

/** Moves everything into a room of another size, keeping its distance to the visible corner. */
export function resizeItems(items: Item[], from: RoomSize, to: RoomSize, view: Quarter): { items: Item[]; lost: number } {
  const d = (TILES[to] - TILES[from]) / 2
  const [sx, sz] = turnXZ(-d, -d, view)
  const kept: Item[] = []
  const roots = items.filter((i) => !i.on)
  for (const item of roots) {
    let next: Item
    if (item.wall !== undefined) {
      const shift = item.wall === view ? -d : item.wall === q4(view + 1) ? d : 0
      next = onWall(item, item.wall, item.x + shift, item.h ?? 3, to)
    } else next = onFloor(item, item.x + sx, item.z + sz, to)
    const ok = settle(next, kept, to, 4)
    if (ok) kept.push(ok)
  }
  const ids = new Set(kept.map((i) => i.id))
  let rest = items.filter((i) => i.on)
  for (let pass = 0; pass < 3; pass++) {
    const ready = rest.filter((i) => ids.has(i.on!))
    ready.forEach((i) => { kept.push(i); ids.add(i.id) })
    rest = rest.filter((i) => !ids.has(i.id))
  }
  return { items: kept, lost: items.length - kept.length }
}
