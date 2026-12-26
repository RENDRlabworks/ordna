import { DEFS } from '../model/catalog'
import { visibleWalls } from '../model/placement'
import type { Quarter } from '../model/types'
import { useStore } from '../store'
import { actors, frameFor, hold, poseCamera, stage, world } from './director'
import { outlines } from './materials'

export type PictureTime = 'day' | 'night' | 'now'

/**
 * Renders the live scene once at another size and time of day, copies it to a
 * 2D canvas, then puts everything back within the same task so nothing flashes.
 */
export function capture(size: number, time: PictureTime, margin = 1.1): HTMLCanvasElement | null {
  const { gl, camera, el, advance } = stage
  if (!gl || !camera || !el || !advance) return null
  const { t, gridFloor, gridWall, walls } = world
  const ratio = gl.getPixelRatio()
  const frozen = [...actors].map(([id, a]) => ({ id, glow: a.glow, age: a.age, lift: a.lift }))
  const lit = new Map(useStore.getState().room.items.map((i) => [i.id, !!DEFS[i.def].glow]))

  world.gridFloor = world.gridWall = 0
  // A wall caught halfway counts as whichever it is becoming.
  world.walls = walls.map((_, k) => (visibleWalls(useStore.getState().room.view).includes(k as Quarter) ? 1 : 0))
  if (time !== 'now') world.t = time === 'night' ? 1 : 0
  for (const [id, a] of actors) {
    a.age = 9
    a.lift = 0
    if (time !== 'now') a.glow = time === 'night' && lit.get(id) ? 1 : 0
  }
  outlines.forEach((m) => (m.visible = false))

  const { scale, mid } = frameFor(world.tiles, size, size, 0, 0, world.tilt)
  hold.pose = () => poseCamera(camera, world.yaw, world.tilt, scale * margin, size, size, mid)
  gl.setPixelRatio(1)
  gl.setSize(size, size, false)
  advance()
  const out = document.createElement('canvas')
  out.width = out.height = size
  out.getContext('2d')!.drawImage(gl.domElement, 0, 0)

  hold.pose = null
  Object.assign(world, { t, gridFloor, gridWall, walls })
  for (const f of frozen) Object.assign(actors.get(f.id)!, { glow: f.glow, age: f.age, lift: f.lift })
  outlines.forEach((m) => (m.visible = true))
  gl.setPixelRatio(ratio)
  gl.setSize(el.clientWidth, el.clientHeight, false)
  advance()
  return out
}

export const thumbnail = () => capture(400, 'now', 1.04)?.toDataURL('image/jpeg', 0.84) ?? ''

export function pictureBlob(time: PictureTime): Promise<Blob | null> {
  const max = stage.gl?.capabilities.maxTextureSize ?? 2048
  const canvas = capture(Math.min(2160, max), time)
  return new Promise((done) => (canvas ? canvas.toBlob(done, 'image/png') : done(null)))
}
