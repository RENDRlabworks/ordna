import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { DirectionalLight, HemisphereLight, PointLight, ShaderMaterial, Vector3 } from 'three'
import { DEFS } from '../model/catalog'
import { TILES } from '../model/types'
import { useStore } from '../store'
import { actors, displayItems, hold, riseOf, smooth, world, yawNow } from './director'
import { moodAt } from './daylight'
import { shadeColor, skyUniforms } from './materials'

/** The gradient the room floats on, with a slow veil of stars after dark. */
function Backdrop() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        depthTest: false, depthWrite: false, toneMapped: false,
        uniforms: { uTop: { value: new Vector3() }, uMid: { value: new Vector3() }, uLow: { value: new Vector3() }, uBloom: { value: new Vector3() }, uDark: { value: 0 }, uRes: { value: new Vector3(1, 1, 1) } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv; uniform vec3 uTop, uMid, uLow, uBloom, uRes; uniform float uDark;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.55, vUv.y));
            c = mix(c, uTop, smoothstep(0.42, 1.0, vUv.y));
            vec2 q = (vUv - vec2(0.5, 0.52)) * vec2(uRes.x / uRes.y, 1.0);
            c = mix(c, uBloom, 0.55 * smoothstep(0.62, 0.0, length(q)));
            float cell = 46.0 * uRes.z;
            vec2 g = floor(gl_FragCoord.xy / cell);
            vec2 f = fract(gl_FragCoord.xy / cell);
            float h = hash(g);
            vec2 at = vec2(0.2 + 0.6 * hash(g + 3.1), 0.2 + 0.6 * hash(g + 7.7));
            float star = smoothstep(1.5, 0.3, length((f - at) * cell) / uRes.z) * step(0.72, h);
            c += star * (0.25 + 0.55 * fract(h * 17.0)) * smoothstep(0.6, 1.0, uDark) * smoothstep(0.25, 0.75, vUv.y) * vec3(1.0, 0.94, 0.86);
            c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  )
  useFrame(({ gl }) => {
    const m = moodAt(smooth(world.t))
    const u = material.uniforms
    u.uTop.value.copy(m.bgTop)
    u.uMid.value.copy(m.bgMid)
    u.uLow.value.copy(m.bgLow)
    u.uBloom.value.copy(m.bloom)
    u.uDark.value = world.t
    u.uRes.value.set(gl.domElement.width, gl.domElement.height, hold.pose ? hold.starScale : gl.getPixelRatio())
  })
  return (
    <mesh material={material} renderOrder={-100} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

function Daylight() {
  const hemi = useRef<HemisphereLight>(null!)
  const sun = useRef<DirectionalLight>(null!)
  const size = useStore((s) => s.room.size)
  const reach = TILES[size] * 0.82 + 1.2
  const res = useMemo(() => (Math.min(window.innerWidth, window.innerHeight) < 600 ? 1536 : 2048), [])

  useFrame(() => {
    const m = moodAt(smooth(world.t))
    hemi.current.color.copy(m.hemiSky)
    hemi.current.groundColor.copy(m.hemiGround)
    hemi.current.intensity = m.hemi
    const L = sun.current
    L.color.copy(m.sun)
    L.intensity = m.sunPower
    // The key light travels with the camera, so shadows always fall towards the back corner.
    const a = yawNow() - 0.45
    L.position.set(Math.sin(a) * 14, 14 * m.sunHeight, Math.cos(a) * 14)
    shadeColor.copy(m.shade)
    skyUniforms.uSkyTop.value.copy(m.skyTop)
    skyUniforms.uSkyLow.value.copy(m.skyLow)
    skyUniforms.uDark.value = world.t
  })

  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight
        key={size} ref={sun} castShadow shadow-mapSize={[res, res]} shadow-radius={5} shadow-bias={-0.0004} shadow-normalBias={0.055} shadow-intensity={0.62}
        shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach} shadow-camera-near={1} shadow-camera-far={50}
      />
    </>
  )
}

const POOL = 5
const slots: (string | null)[] = Array(POOL).fill(null)
const probe = new Vector3()

/**
 * A fixed handful of real lights is shared out among whatever is switched on.
 * The count never changes, so nothing recompiles, and every other lamp still
 * glows through its emissive parts and halo.
 */
function Lamps() {
  const refs = useRef<(PointLight | null)[]>([])
  useFrame(() => {
    const items = displayItems().filter((i) => DEFS[i.def].emitters)
    const byId = new Map(items.map((i) => [i.id, i]))
    for (let n = 0; n < POOL; n++) {
      const id = slots[n]
      if (id && (!byId.has(id) || (actors.get(id)?.glow ?? 0) <= 0)) slots[n] = null
    }
    const waiting = items
      .filter((i) => (actors.get(i.id)?.glow ?? 0) > 0 && !slots.includes(i.id))
      .sort((a, b) => DEFS[b.def].emitters![0].power - DEFS[a.def].emitters![0].power)
    for (const i of waiting) {
      const free = slots.indexOf(null)
      if (free < 0) break
      slots[free] = i.id
    }
    for (let n = 0; n < POOL; n++) {
      const light = refs.current[n]!
      const item = slots[n] ? byId.get(slots[n]!) : undefined
      const a = item && actors.get(item.id)
      if (!item || !a) {
        light.intensity = 0
        continue
      }
      const e = DEFS[item.def].emitters![0]
      probe.set(...e.at)
      const [c, s] = [Math.cos(a.wa), Math.sin(a.wa)]
      light.position.set(a.wx + probe.x * c + probe.z * s, a.wy + probe.y + a.lift, a.wz - probe.x * s + probe.z * c)
      light.color.set(e.color)
      light.distance = e.reach
      light.intensity = e.power * smooth(a.glow) * riseOf(a)
    }
  })
  return Array.from({ length: POOL }, (_, n) => (
    <pointLight key={n} ref={(l) => { refs.current[n] = l }} intensity={0} decay={1.5} />
  ))
}

export function Atmosphere() {
  return (
    <>
      <Backdrop />
      <Daylight />
      <Lamps />
    </>
  )
}
