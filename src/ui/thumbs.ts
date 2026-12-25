import { Box3, DirectionalLight, HemisphereLight, Mesh, NeutralToneMapping, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { DEFS, geometryFor } from '../model/catalog'
import { furnitureMaterial, skyUniforms } from '../scene/materials'

/**
 * Tray pictures are rendered from the real models, one at a time while the
 * browser is idle, in a tiny renderer of their own that is released when done.
 */
const SIZE = 208
const cache = new Map<string, string>()
const waiting = new Map<string, ((url: string) => void)[]>()
let studio: { gl: WebGLRenderer; scene: Scene; cam: OrthographicCamera; mesh: Mesh } | null = null
let running = false
let closing = 0

function open() {
  if (studio) return studio
  const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  gl.setSize(SIZE, SIZE, false)
  gl.toneMapping = NeutralToneMapping
  const scene = new Scene()
  const sun = new DirectionalLight('#FFEBD2', 1.9)
  sun.position.set(1.2, 3.4, 4.6)
  scene.add(new HemisphereLight('#FFF8EF', '#EBCDB6', 2.1), sun)
  const mesh = new Mesh(undefined, furnitureMaterial())
  scene.add(mesh)
  studio = { gl, scene, cam: new OrthographicCamera(), mesh }
  return studio
}

function shoot(id: string, v: number) {
  const { gl, scene, cam, mesh } = open()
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
  // Glass always shows a daytime sky here, whatever the room is doing.
  const { uSkyTop, uSkyLow, uDark } = skyUniforms
  const keep = [uSkyTop.value.getHex(), uSkyLow.value.getHex(), uDark.value]
  uSkyTop.value.set('#A6CDE6')
  uSkyLow.value.set('#FBE7D0')
  uDark.value = 0
  gl.render(scene, cam)
  uSkyTop.value.setHex(keep[0])
  uSkyLow.value.setHex(keep[1])
  uDark.value = keep[2]
  return gl.domElement.toDataURL('image/png')
}

function work() {
  const next = waiting.entries().next().value
  if (!next) {
    running = false
    closing = window.setTimeout(() => {
      studio?.gl.dispose()
      studio?.gl.forceContextLoss()
      studio = null
    }, 8000)
    return
  }
  const [key, done] = next
  waiting.delete(key)
  const [id, v] = key.split(':')
  const url = shoot(id, +v)
  cache.set(key, url)
  done.forEach((f) => f(url))
  setTimeout(work, 0)
}

export const peekThumb = (id: string, v: number) => cache.get(`${id}:${v}`)

export function requestThumb(id: string, v: number, done: (url: string) => void) {
  const key = `${id}:${v}`
  const have = cache.get(key)
  if (have) return done(have)
  waiting.set(key, [...(waiting.get(key) ?? []), done])
  clearTimeout(closing)
  if (!running) {
    running = true
    setTimeout(work, 30)
  }
}
