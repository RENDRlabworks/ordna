import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { NeutralToneMapping, OrthographicCamera } from 'three'
import { camera as thumbPort, useStore } from '../store'
import { Atmosphere } from './Atmosphere'
import { hold, stage, step } from './director'
import { pointerDown, pointerMove, pointerUp, wheel } from './interaction'
import { Footprint, OpenTops } from './Markers'
import { outlineGap, outlineRing } from './materials'
import { Pieces } from './Pieces'
import { Shell } from './Shell'
import { thumbnail } from './snapshot'

const camera = new OrthographicCamera()
;(camera as OrthographicCamera & { manual: boolean }).manual = true
stage.camera = camera
thumbPort.thumb = thumbnail

/** Runs the director each frame and asks for another only while something moves. */
function Director() {
  const get = useThree((s) => s.get)
  const invalidate = useThree((s) => s.invalidate)
  const last = useRef(0)
  const idle = useRef(true)

  useLayoutEffect(() => {
    const { gl, scene, advance } = get()
    Object.assign(stage, { gl, scene, wake: () => invalidate(), advance: () => advance(performance.now()) })
    const wake = () => invalidate()
    // Phones may drop the graphics context in the background: redraw once it is back.
    gl.domElement.addEventListener('webglcontextrestored', wake)
    const off = useStore.subscribe(wake)
    return () => {
      off()
      gl.domElement.removeEventListener('webglcontextrestored', wake)
    }
  }, [get, invalidate])

  useFrame(({ size }) => {
    const now = performance.now()
    // After a rest the clock restarts, so nothing jumps ahead.
    const dt = idle.current ? 1 / 60 : Math.min(1 / 15, (now - last.current) / 1000)
    last.current = now
    const busy = step(dt, { w: size.width, h: size.height })
    if (hold.pose) return
    const px = (camera.right - camera.left) / size.width
    outlineGap.uniforms.uWidth.value = px * 1.8
    outlineRing.uniforms.uWidth.value = px * 4.4
    idle.current = !busy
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
        gl={{ antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }}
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
