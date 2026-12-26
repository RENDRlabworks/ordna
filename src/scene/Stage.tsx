import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { CustomToneMapping, OrthographicCamera } from 'three'
import { camera as thumbPort, useStore } from '../store'
import { Atmosphere } from './Atmosphere'
import { hold, stage, step } from './director'
import { pointerDown, pointerMove, pointerUp, wheel } from './interaction'
import { Footprint, OpenTops } from './Markers'
import { outlineGap, outlineRing } from './materials'
import { Pieces } from './Pieces'
import { Shell } from './Shell'
import { thumbnail } from './snapshot'
import { kitFor } from './surfaces'

const camera = new OrthographicCamera()
;(camera as OrthographicCamera & { manual: boolean }).manual = true
stage.camera = camera
thumbPort.thumb = thumbnail

/** Below this many frames a second, movement is drawn a little softer. */
const SMOOTH = 42
const SOFTER = [1, 0.75, 0.55]

/** Runs the director each frame and asks for another only while something moves. */
function Director() {
  const get = useThree((s) => s.get)
  const invalidate = useThree((s) => s.invalidate)
  const last = useRef(0)
  const idle = useRef(true)
  const pace = useRef({ frame: 1 / 60, count: 0, level: 0 })

  useLayoutEffect(() => {
    const { gl, scene, advance } = get()
    Object.assign(stage, { gl, scene, wake: () => invalidate(), advance: () => advance(performance.now()) })
    const wake = () => invalidate()
    // Phones may drop the graphics context in the background: repaint the materials and redraw once it is back.
    const revive = () => {
      kitFor(gl).repaint()
      invalidate()
    }
    gl.domElement.addEventListener('webglcontextrestored', revive)
    const off = useStore.subscribe(wake)
    return () => {
      off()
      gl.domElement.removeEventListener('webglcontextrestored', revive)
    }
  }, [get, invalidate])

  useFrame(({ size }) => {
    const now = performance.now()
    // After a rest the clock restarts, so nothing jumps ahead.
    const dt = idle.current ? 1 / 60 : Math.min(1 / 15, (now - last.current) / 1000)
    last.current = now
    const p = pace.current
    if (idle.current) p.count = 0
    else {
      p.frame += (dt - p.frame) * 0.1
      if (++p.count > 24 && p.frame > 1 / SMOOTH && p.level < SOFTER.length - 1) {
        p.level++
        p.count = 0
        p.frame = 1 / 60
      }
    }
    const busy = step(dt, { w: size.width, h: size.height })
    if (hold.pose) return
    const px = (camera.right - camera.left) / size.width
    outlineGap.uniforms.uWidth.value = px * 1.3
    outlineRing.uniforms.uWidth.value = px * 2.9
    idle.current = !busy
    // Slower phones trade sharpness for smoothness while things move, and get it back at rest.
    const full = Math.min(2, Math.max(1, window.devicePixelRatio))
    const dpr = busy ? Math.max(1, full * SOFTER[p.level]) : full
    if (get().viewport.dpr !== dpr) get().setDpr(dpr)
    if (busy) invalidate()
  }, -1)
  return null
}

export function Stage() {
  const host = useRef<HTMLDivElement>(null!)

  useEffect(() => {
    const el = host.current
    stage.el = el
    const down = (e: PointerEvent) => pointerDown(e)
    const stop = (e: Event) => e.preventDefault()
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', pointerMove)
    el.addEventListener('pointerup', pointerUp)
    el.addEventListener('pointercancel', pointerUp)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('contextmenu', stop)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', pointerMove)
      el.removeEventListener('pointerup', pointerUp)
      el.removeEventListener('pointercancel', pointerUp)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('contextmenu', stop)
    }
  }, [])

  const epoch = useStore((s) => s.epoch)
  return (
    <div ref={host} className="stage" role="img" aria-label="Your room">
      <Canvas
        camera={camera}
        frameloop="demand"
        shadows="percentage"
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance', toneMapping: CustomToneMapping }}
      >
        <Director />
        <Atmosphere />
        <Shell />
        <Pieces key={epoch} />
        <OpenTops />
        <Footprint />
      </Canvas>
    </div>
  )
}
