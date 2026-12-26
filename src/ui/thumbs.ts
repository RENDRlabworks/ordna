import { Box3, CustomToneMapping, DirectionalLight, HemisphereLight, Mesh, OrthographicCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer, type Material } from 'three'
import { DEFS, geometryFor } from '../model/catalog'
import type { Finish } from '../model/finishes'
import { finishMaterial, furnitureMaterial, skyUniforms, studioUniforms } from '../scene/materials'
import { isTinted, kitFor, spanOf } from '../scene/surfaces'

/**
 * Tray pictures are rendered from the real models and materials, one at a time
 * while the browser is idle, in a tiny renderer of their own that is released
 * when done.
 */
const SIZE = 208
/** Floor tiles shown on a wall or floor sample. */
const SAMPLE = 1.7
const cache = new Map<string, string>()
const waiting = new Map<string, { shoot: () => string; done: ((url: string) => void)[] }>()
let studio: { gl: WebGLRenderer; scene: Scene; cam: OrthographicCamera; mesh: Mesh; furniture: Material } | null = null
let running = false
let closing = 0

function open() {
  if (studio) return studio
  const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  gl.setSize(SIZE, SIZE, false)
  gl.toneMapping = CustomToneMapping
  const scene = new Scene()
  const sun = new DirectionalLight('#FFF1DE', 2.3)
  sun.position.set(1.2, 3.4, 4.6)
  scene.add(new HemisphereLight('#FFFDF9', '#C9BDAD', 2.0), sun)
  const furniture = furnitureMaterial(kitFor(gl, 1))
  const mesh = new Mesh(undefined, furniture)
  scene.add(mesh)
  studio = { gl, scene, cam: new OrthographicCamera(), mesh, furniture }
  return studio
}

/** Renders with daytime reflections and sky, whatever the room is doing. */
function snap() {
  const { gl, scene, cam } = open()
  const shared = { ...skyUniforms, ...studioUniforms }
  const day = { uSkyTop: '#A9BCC6', uSkyLow: '#E8E4DA', uKey: '#FFFDF8', uFill: '#C6C3BD' }
  const names = Object.keys(day) as (keyof typeof day)[]
  const keep = names.map((k) => shared[k].value.getHex())
  names.forEach((k) => shared[k].value.set(day[k]))
  gl.render(scene, cam)
  names.forEach((k, i) => shared[k].value.setHex(keep[i]))
  return gl.domElement.toDataURL('image/png')
}

function shootFinish(f: Finish) {
  const { gl, cam, mesh } = open()
  const n = SAMPLE / spanOf(f.surface)
  const material = finishMaterial(kitFor(gl).finish(f.surface), isTinted(f.surface) ? f.base : '#ffffff', [n, n])
  const plane = new PlaneGeometry(2, 2)
  Object.assign(mesh, { geometry: plane, material })
  Object.assign(cam, { left: -1, right: 1, top: 1, bottom: -1, near: 0.1, far: 80 })
  cam.position.set(0, 0, 10)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld()
  cam.updateProjectionMatrix()
  const url = snap()
  material.dispose()
  plane.dispose()
  return url
}

function shootItem(id: string, v: number) {
  const { cam, mesh, furniture } = open()
  mesh.material = furniture
  mesh.geometry = geometryFor(id, v)
  const box = new Box3().copy(mesh.geometry.boundingBox!)
  const mid = box.getCenter(new Vector3())
  const wall = DEFS[id].kind === 'wall'
  const [yaw, tilt] = wall ? [0.5, 0.32] : [Math.PI / 4, 0.56]
  cam.position.set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)).multiplyScalar(30).add(mid)
  cam.lookAt(mid)
  cam.updateMatrixWorld()
  // Fit the projected corners rather than the sphere, so small and flat things fill the card.
  let half = 0
  const inv = cam.matrixWorldInverse
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
  for (let i = 0; i < 8; i++) {
    const p = new Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv)
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
  }
  half = Math.max(x1 - x0, y1 - y0) / 2 * 1.06
  // Tiny pieces keep a little air so a mug does not look as big as a sofa.
  half = Math.max(half, 0.42)
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
  Object.assign(cam, { left: cx - half, right: cx + half, top: cy + half, bottom: cy - half, near: 0.1, far: 80 })
  cam.updateProjectionMatrix()
  return snap()
}

function work() {
  const next = waiting.entries().next().value
  if (!next) {
    running = false
    closing = window.setTimeout(() => {
      if (!studio) return
      kitFor(studio.gl).dispose()
      studio.gl.dispose()
      studio.gl.forceContextLoss()
      studio = null
    }, 8000)
    return
  }
  const [key, { shoot, done }] = next
  waiting.delete(key)
  const url = shoot()
  cache.set(key, url)
  done.forEach((f) => f(url))
  setTimeout(work, 0)
}

export const itemKey = (id: string, v = 0) => `item:${id}:${v}`
export const finishKey = (f: Finish) => `finish:${f.id}`
export const peekThumb = (key: string) => cache.get(key)

function request(key: string, shoot: () => string, done: (url: string) => void) {
  const have = cache.get(key)
  if (have) return done(have)
  waiting.set(key, { shoot, done: [...(waiting.get(key)?.done ?? []), done] })
  clearTimeout(closing)
  if (!running) {
    running = true
    setTimeout(work, 30)
  }
}
export const requestItem = (id: string, v: number, done: (url: string) => void) => request(itemKey(id, v), () => shootItem(id, v), done)
export const requestFinish = (f: Finish, done: (url: string) => void) => request(finishKey(f), () => shootFinish(f), done)
