import { DEFS } from './catalog'
import { FLOORS, WALLS } from './finishes'
import { viewAt } from './placement'
import { clampTilt, type Item, type Room, type SavedRoom } from './types'

const ROOMS = 'ordna.rooms.v1'
const CURRENT = 'ordna.current.v1'
const THEME = 'ordna.theme'

export type ThemeChoice = 'auto' | 'light' | 'dark'

const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

function cleanItem(i: Item): boolean {
  if (!i || typeof i.id !== 'string' || !DEFS[i.def]) return false
  if (![0, 1, 2, 3].includes(i.r) || !num(i.x) || !num(i.z) || !num(i.v)) return false
  return DEFS[i.def].kind !== 'wall' || ([0, 1, 2, 3].includes(i.wall as number) && num(i.h))
}

/** Drops anything a hand-edited or older save could contain that would break the scene. */
export function cleanRoom<T extends Room>(raw: unknown): T | null {
  const r = raw as T
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !Array.isArray(r.items)) return null
  if (!['s', 'm', 'l'].includes(r.size)) return null
  const items = r.items.filter(cleanItem)
  const ids = new Set(items.map((i) => i.id))
  const view = [0, 1, 2, 3].includes(r.view) ? r.view : 0
  const { yaw: _yaw, tilt: _tilt, ...rest } = r
  return {
    ...(rest as T),
    name: typeof r.name === 'string' && r.name ? r.name : 'Room',
    wall: WALLS.some((w) => w.id === r.wall) ? r.wall : WALLS[0].id,
    floor: FLOORS.some((f) => f.id === r.floor) ? r.floor : FLOORS[0].id,
    view: num(r.yaw) ? viewAt(r.yaw, view) : view,
    ...(num(r.yaw) && { yaw: r.yaw }),
    ...(num(r.tilt) && { tilt: clampTilt(r.tilt) }),
    night: !!r.night,
    items: items.filter((i) => !i.on || (ids.has(i.on) && i.on !== i.id)),
  }
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const loadCurrent = () => cleanRoom<Room>(read(CURRENT))
export const saveCurrent = (r: Room) => write(CURRENT, r)
export function loadRooms(): SavedRoom[] {
  const raw = read(ROOMS)
  return Array.isArray(raw) ? raw.map((r) => cleanRoom<SavedRoom>(r)).filter((r): r is SavedRoom => !!r) : []
}
export const saveRooms = (r: SavedRoom[]) => write(ROOMS, r)

export function loadTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(THEME)
    return t === 'light' || t === 'dark' ? t : 'auto'
  } catch {
    return 'auto'
  }
}
export function saveTheme(t: ThemeChoice) {
  try {
    localStorage.setItem(THEME, t)
  } catch {
    /* Private mode: the choice lasts for this visit only. */
  }
}

/** True once per device, for gentle one-off hints. */
export function firstTime(key: string) {
  try {
    if (localStorage.getItem(key)) return false
    localStorage.setItem(key, '1')
    return true
  } catch {
    return false
  }
}
