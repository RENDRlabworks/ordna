import type { Group, Material, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, Sprite, WebGLRenderer } from 'three'
import { DEFS } from '../model/catalog'
import { indexItems, topOf, turnXZ } from '../model/placement'
import { SLAB, TILES, WALL_H, WALL_T, type Item, type Quarter, type Room } from '../model/types'
import { useStore } from '../store'

/**
 * Everything that moves lives here, outside React: the camera yaw, the time of
 * day, each item's displayed position and how lit it is. `step` advances it and
 * reports whether another frame is needed, so the canvas can sleep when idle.
 */

export const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const smooth = (t: number) => t * t * (3 - 2 * t)
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

export const DUSK_SECONDS = 2
const DAWN_SECONDS = 1.6
const DROP_SECONDS = 0.7

export interface Actor {
  /** Position in the parent's frame, or world space for free-standing items. */
  x: number
  y: number
  z: number
  a: number
  parent: string | undefined
  /** World placement for this frame. */
  wx: number
  wy: number
  wz: number
  wa: number
  wall: Quarter | undefined
  lift: number
  /** Seconds since the drop began. Negative while waiting its turn. */
  age: number
  /** 1 while present, runs to 0 when removed. */
  life: number
  glow: number
  glowWait: number
  glowRate: number
  shake: number
}

export interface Parts {
  group: Group
  mesh: Mesh
  blob: Mesh | null
  halos: Sprite[]
}

export const actors = new Map<string, Actor>()
export const parts = new Map<string, Parts>()

export const world = {
  yaw: Math.PI / 4,
  /** Live yaw offset while a finger is swiping the room round. */
  swipe: 0,
  /** 0 is day, 1 is night. */
  t: 0,
  lightsOn: false,
  zoom: 1,
  panX: 0,
  panY: 0,
  tiles: 8,
  /** Space covered at the bottom and top, eased. */
  inset: 0,
  insetTop: 76,
  gridFloor: 0,
  gridWall: 0,
}

export const stage: { gl?: WebGLRenderer; scene?: Scene; camera?: OrthographicCamera; el?: HTMLElement; advance?: () => void; wake: () => void } = { wake: () => {} }

/** While a picture is taken, the clock stands still and the camera poses. */
export const hold: { pose: (() => void) | null; starScale: number } = { pose: null, starScale: 1 }

export const ELEVATION = (35 * Math.PI) / 180
export const yawNow = () => world.yaw + world.swipe
/** 1 for walls behind the room, 0 for walls between it and the camera. */
export function wallRise(k: number, yaw = yawNow()) {
  return smooth(clamp01((Math.cos(yaw - (k * Math.PI) / 2) + 0.12) / 0.5))
}

const approach = (from: number, to: number, rate: number, dt: number) => {
  const next = to + (from - to) * Math.exp(-rate * dt)
  return Math.abs(next - to) < 0.0015 ? to : next
}

const nearestAngle = (from: number, to: number) => to + Math.round((from - to) / (Math.PI * 2)) * Math.PI * 2

/** Space the interface leaves for the room, in CSS pixels. */
export const insets = { top: 76, bottom: 240, tucked: 96 }
/** Phones on their side: controls move to the corners and the room takes the full height. */
export const isShort = (h: number) => h <= 520

let seenEpoch = -1
let seenNight: boolean | null = null

function newActor(age: number): Actor {
  return { x: 0, y: 0, z: 0, a: 0, parent: undefined, wx: 0, wy: 0, wz: 0, wa: 0, wall: undefined, lift: 0, age, life: 1, glow: 0, glowWait: 0, glowRate: 2, shake: 0 }
}

const GLOW_ORDER = { lamp: 0, string: 1, screen: 2 } as const

/** Queues every light: lamps first, then string lights, then screens, left to right on screen. */
export function scheduleLights(items: Item[], delay: number) {
  const yaw = yawNow()
  const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)]
  const lit = items
    .filter((i) => DEFS[i.def].glow)
    .map((i) => {
      const a = actors.get(i.id)
      return { i, kind: GLOW_ORDER[DEFS[i.def].glow!], sx: a ? a.wx * rx + a.wz * rz : 0 }
    })
    .sort((p, q) => p.kind - q.kind || p.sx - q.sx)
  const gap = Math.max(0.16, Math.min(0.42, 3 / Math.max(1, lit.length)))
  let at = delay
  for (const { i, kind } of lit) {
    const a = actors.get(i.id)
    if (!a) continue
    a.glowWait = at
    a.glowRate = kind === 1 ? 0.75 : 1.7
    at += gap * (kind === 1 ? 1.8 : 1)
  }
}

export function displayItems(): Item[] {
  const { room, drag } = useStore.getState()
  if (!drag) return room.items
  return drag.fresh ? [...room.items, drag.item] : room.items.map((i) => (i.id === drag.item.id ? drag.item : i))
}

/** Where an item wants to be, in its own frame. */
function target(item: Item, room: Room, byId: Map<string, Item>) {
  if (item.wall !== undefined) {
    const [x, z] = turnXZ(item.x, -TILES[room.size] / 2, item.wall)
    return { x, y: item.h ?? 3, z, a: (item.wall * Math.PI) / 2, parent: undefined, wall: item.wall }
  }
  const p = item.on ? byId.get(item.on) : undefined
  if (p) return { x: item.x, y: topOf(DEFS[p.def])?.y ?? 0, z: item.z, a: (item.r * Math.PI) / 2, parent: p.id, wall: undefined }
  return { x: item.x, y: 0, z: item.z, a: (item.r * Math.PI) / 2, parent: undefined, wall: undefined }
}

/** Advances the scene by dt seconds. Returns true while something is still moving. */
export function step(dt: number, viewport: { w: number; h: number }): boolean {
  if (hold.pose) {
    applyActors()
    hold.pose()
    return false
  }
  const s = useStore.getState()
  const { room, drag, turns } = s
  let busy = false
  const ease = (key: 'yaw' | 'tiles' | 'inset' | 'insetTop' | 'gridFloor' | 'gridWall' | 'zoom' | 'panX' | 'panY', to: number, rate: number) => {
    const was = world[key]
    if (was === to) return
    world[key] = calm ? to : approach(was, to, rate, dt)
    busy = true
  }

  // A different room: start its pieces dropping in one after another.
  const fresh = seenEpoch !== s.epoch
  if (fresh) {
    seenEpoch = s.epoch
    actors.clear()
    world.zoom = 1
    world.panX = world.panY = 0
  }
  const aim = Math.PI / 4 + (turns * Math.PI) / 2
  if (fresh) world.yaw = aim

  ease('yaw', aim, 5.2)
  ease('tiles', TILES[room.size], 5)
  if (world.inset === 0) world.inset = s.trayOpen || s.setup ? insets.bottom : insets.tucked
  ease('insetTop', isShort(viewport.h) ? 14 : s.setup ? 34 : insets.top, 4)
  ease('inset', s.trayOpen || s.setup ? insets.bottom : insets.tucked, room.night ? 2.2 : 4)

  const inHand = drag?.item ?? s.armed
  const kind = inHand && DEFS[inHand.def].kind
  ease('gridFloor', kind && kind !== 'wall' ? 1 : 0, 9)
  ease('gridWall', kind === 'wall' ? 1 : 0, 9)

  // Time of day.
  if (seenNight === null || fresh) {
    seenNight = room.night
    world.t = room.night ? 1 : 0
    world.lightsOn = room.night
  } else if (seenNight !== room.night) {
    seenNight = room.night
    world.lightsOn = room.night
    if (room.night) scheduleLights(room.items, DUSK_SECONDS * (1 - world.t) + 0.1)
  }
  const goal = room.night ? 1 : 0
  if (world.t !== goal) {
    const speed = dt / (room.night ? DUSK_SECONDS : DAWN_SECONDS)
    world.t = goal ? Math.min(1, world.t + speed) : Math.max(0, world.t - speed)
    busy = true
  }

  // Items.
  const items = displayItems()
  const byId = indexItems(items)
  const alive = new Set<string>()
  const order = [...items].sort((a, b) => depthOf(a, byId) - depthOf(b, byId))
  let stagger = 0
  for (const item of order) {
    alive.add(item.id)
    const to = target(item, room, byId)
    let a = actors.get(item.id)
    if (!a) {
      a = newActor(calm ? 9 : fresh ? -0.12 - stagger++ * 0.075 : 0)
      if (fresh && !calm && DEFS[item.def].kind === 'rug') a.age = -0.02
      Object.assign(a, { x: to.x, y: to.y, z: to.z, a: to.a, parent: to.parent })
      if (world.lightsOn) {
        a.glow = fresh ? 1 : 0
        a.glowWait = fresh ? 0 : 0.75
      }
      actors.set(item.id, a)
    }
    if (a.parent !== to.parent) {
      // Hop between frames without a visible jump.
      const p = to.parent ? actors.get(to.parent) : undefined
      if (p) {
        const [dx, dz] = [a.wx - p.wx, a.wz - p.wz]
        const [c, n] = [Math.cos(p.wa), Math.sin(p.wa)]
        a.x = dx * c - dz * n
        a.z = dx * n + dz * c
        a.y = a.wy - p.wy
        a.a = a.wa - p.wa
      } else {
        a.x = a.wx
        a.y = a.wy
        a.z = a.wz
        a.a = a.wa
      }
      a.parent = to.parent
    }
    a.wall = to.wall ?? (to.parent ? actors.get(to.parent)?.wall : undefined)
    const held = drag?.item.id === item.id
    const rate = held ? 20 : 11
    const angle = nearestAngle(a.a, to.a)
    if (a.x !== to.x || a.y !== to.y || a.z !== to.z || a.a !== angle) {
      a.x = approach(a.x, to.x, rate, dt)
      a.y = approach(a.y, to.y, rate, dt)
      a.z = approach(a.z, to.z, rate, dt)
      a.a = approach(a.a, angle, 9, dt)
      busy = true
    }
    const lift = held ? 0.28 : 0
    if (a.lift !== lift) {
      a.lift = approach(a.lift, lift, 10, dt)
      busy = true
    }
    if (a.age < DROP_SECONDS) {
      a.age += dt
      busy = true
    }
    if (a.life < 1) {
      a.life = Math.min(1, a.life + dt * 5)
      busy = true
    }
    // Lights.
    const wantsGlow = world.lightsOn && DEFS[item.def].glow ? 1 : 0
    if (a.glow !== wantsGlow) {
      busy = true
      if (wantsGlow && a.glowWait > 0) a.glowWait -= dt
      else if (wantsGlow) a.glow = Math.min(1, a.glow + dt * a.glowRate)
      else a.glow = Math.max(0, a.glow - dt * 2.6)
    }
    place(a)
  }
  for (const [id, a] of actors) {
    if (alive.has(id)) continue
    a.life -= dt * (calm ? 100 : 4.5)
    a.glow = Math.max(0, a.glow - dt * 5)
    busy = true
    if (a.life <= 0) actors.delete(id)
  }

  applyActors()
  aimCamera(viewport)
  return busy
}

function depthOf(i: Item, byId: Map<string, Item>): number {
  let d = 0
  let p = i.on ? byId.get(i.on) : undefined
  while (p && d < 4) {
    d++
    p = p.on ? byId.get(p.on) : undefined
  }
  return d
}

function place(a: Actor) {
  const p = a.parent ? actors.get(a.parent) : undefined
  if (p) {
    const [c, n] = [Math.cos(p.wa), Math.sin(p.wa)]
    a.wx = p.wx + a.x * c + a.z * n
    a.wz = p.wz - a.x * n + a.z * c
    a.wy = p.wy + a.y + p.lift
    a.wa = p.wa + a.a
  } else {
    a.wx = a.x
    a.wy = a.y
    a.wz = a.z
    a.wa = a.a
  }
}

/** 0 at the start of the drop, 1 when settled. Shadows grow with it. */
export const landed = (a: Actor) => smooth(clamp01(a.age / DROP_SECONDS)) * Math.max(0, a.life)
export const riseOf = (a: Actor) => (a.wall === undefined ? 1 : wallRise(a.wall))

function applyActors() {
  for (const [id, a] of actors) {
    const p = parts.get(id)
    if (!p) continue
    const t = clamp01(a.age / DROP_SECONDS)
    const e = easeOut(t)
    // A single soft give on landing instead of a bounce.
    const press = t > 0.55 && t < 1 ? Math.sin(((t - 0.55) / 0.45) * Math.PI) * 0.028 : 0
    const life = easeOut(clamp01(a.life))
    const size = (0.86 + 0.14 * e) * (0.7 + 0.3 * life)
    const rise = riseOf(a)
    const hang = a.wall !== undefined
    p.group.visible = a.age > 0 && a.life > 0.02 && rise > 0.02
    if (hang) {
      const [nx, nz] = turnXZ(0, 1, a.wall!)
      const out = (1 - e) * 0.9 + a.lift * 0.7
      p.group.position.set(a.wx + nx * out, a.wy * rise, a.wz + nz * out)
    } else p.group.position.set(a.wx, a.wy + (1 - e) * 1.25 + a.lift, a.wz)
    p.group.rotation.y = a.wa
    p.group.scale.set(size * (1 + press), size * (1 - press) * rise, size * (1 + press))
    const on = (p.mesh.material as Material).userData.on as { value: number }
    on.value = a.glow
    for (const h of p.halos) {
      const seq = h.userData.seq as number
      const lit = seq < 0 ? smooth(a.glow) * 0.46 : smooth(clamp01((a.glow - seq * 0.8) / 0.2)) * 0.62
      h.material.opacity = lit * rise * life
      h.visible = h.material.opacity > 0.005
    }
    if (p.blob) {
      const grow = landed(a) * (1 - (a.lift / 0.28) * 0.35)
      const base = a.parent ? 0.014 : 0.064
      p.blob.visible = grow > 0.01 && rise > 0.02
      p.blob.position.set(a.wx, a.wy * rise + base, a.wz)
      p.blob.rotation.set(-Math.PI / 2, 0, a.wa)
      const s = 0.55 + 0.45 * grow
      p.blob.scale.set(p.blob.userData.w * s, p.blob.userData.d * s, 1)
      ;(p.blob.material as MeshBasicMaterial).opacity = grow * p.blob.userData.dark * (a.parent ? 0.7 : 1)
    }
  }
}

/** Fits the room between the top bar and the tray, looking down at a fixed isometric angle. */
export function frameFor(tiles: number, w: number, h: number, top: number, bottom: number) {
  const W = tiles + WALL_T * 2
  const [ce, se] = [Math.cos(ELEVATION), Math.sin(ELEVATION)]
  const up = WALL_H * ce + (W / Math.SQRT2) * se
  const down = (W / Math.SQRT2) * se + SLAB * ce
  const wide = W * Math.SQRT2
  const freeH = Math.max(160, h - top - bottom)
  const scale = Math.max((wide * 1.045) / w, ((up + down) * 1.04) / freeH)
  // World height that should sit in the middle of the free area.
  const mid = (up - down) / 2
  const shift = ((top - bottom) / 2) * scale
  return { scale, mid: mid + shift }
}

function aimCamera({ w, h }: { w: number; h: number }) {
  const cam = stage.camera
  if (!cam) return
  const { scale, mid } = frameFor(world.tiles, w, h, world.insetTop, isShort(h) ? world.inset - Math.min(60, world.inset) : world.inset)
  poseCamera(cam, yawNow(), scale / world.zoom, w, h, mid, world.panX, world.panY)
}

export function poseCamera(cam: OrthographicCamera, yaw: number, scale: number, w: number, h: number, mid: number, panX = 0, panY = 0) {
  cam.left = (-w / 2) * scale + panX
  cam.right = (w / 2) * scale + panX
  cam.top = (h / 2) * scale + mid + panY
  cam.bottom = (-h / 2) * scale + mid + panY
  cam.near = 0.1
  cam.far = 120
  const D = 50
  cam.position.set(Math.sin(yaw) * Math.cos(ELEVATION) * D, Math.sin(ELEVATION) * D, Math.cos(yaw) * Math.cos(ELEVATION) * D)
  cam.lookAt(0, 0, 0)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
