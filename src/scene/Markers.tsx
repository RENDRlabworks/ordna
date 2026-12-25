import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Vector3, type Mesh } from 'three'
import { DEFS } from '../model/catalog'
import { indexItems, topOf, transformOf, visibleWalls } from '../model/placement'
import { useStore } from '../store'
import { actors, displayItems, hold, wallRise, world } from './director'
import { markerMaterial } from './materials'

const PEACH = new Vector3(0.97, 0.63, 0.46)
const BLOCKED = new Vector3(0.55, 0.45, 0.6)

/** The patch under the piece in hand. */
export function Footprint() {
  const mesh = useRef<Mesh>(null!)
  const material = useMemo(markerMaterial, [])
  useFrame(() => {
    const { drag, room } = useStore.getState()
    const u = material.uniforms
    const goal = drag ? 0.95 : 0
    u.uAlpha.value += (goal - u.uAlpha.value) * (drag ? 1 : 0.3)
    mesh.current.visible = u.uAlpha.value > 0.02 && !hold.pose
    if (!drag) return
    const def = DEFS[drag.item.def]
    const t = transformOf(drag.item, indexItems(displayItems()), room.size)
    u.uColor.value.copy(drag.valid ? PEACH : BLOCKED)
    u.uSize.value.set(def.size[0], def.size[1])
    const m = mesh.current
    m.scale.set(def.size[0], def.size[1], 1)
    if (def.kind === 'wall') {
      m.rotation.set(0, (t.r * Math.PI) / 2, 0)
      const [nx, nz] = [Math.sin((t.r * Math.PI) / 2), Math.cos((t.r * Math.PI) / 2)]
      m.position.set(t.x + nx * 0.02, t.y, t.z + nz * 0.02)
    } else {
      m.rotation.set(-Math.PI / 2, 0, (t.r * Math.PI) / 2)
      m.position.set(t.x, t.y + (t.y > 0 ? 0.02 : 0.075), t.z)
    }
  })
  return (
    <mesh ref={mesh} material={material} renderOrder={5} visible={false}>
      <planeGeometry />
    </mesh>
  )
}

/** While a small piece is in hand, every surface it can sit on lights up softly. */
export function OpenTops() {
  const held = useStore((s) => s.drag?.item.def ?? s.armed?.def)
  const heldId = useStore((s) => s.drag?.item.id)
  const items = useStore((s) => s.room.items)
  const view = useStore((s) => s.room.view)
  const def = held ? DEFS[held] : undefined
  if (def?.kind !== 'small') return null
  const open = items.filter((i) => {
    const t = i.id !== heldId && topOf(DEFS[i.def])
    if (!t || (i.wall !== undefined && !visibleWalls(view).includes(i.wall))) return false
    return (t.w >= def.size[0] && t.d >= def.size[1]) || (t.w >= def.size[1] && t.d >= def.size[0])
  })
  return open.map((i) => <OpenTop key={i.id} id={i.id} def={i.def} />)
}

function OpenTop({ id, def }: { id: string; def: string }) {
  const mesh = useRef<Mesh>(null!)
  const material = useMemo(markerMaterial, [])
  const t = topOf(DEFS[def])!
  useFrame(() => {
    const a = actors.get(id)
    if (!a) return
    const [c, s] = [Math.cos(a.wa), Math.sin(a.wa)]
    mesh.current.position.set(a.wx + t.x * c + t.z * s, a.wy + t.y + 0.012, a.wz - t.x * s + t.z * c)
    mesh.current.rotation.set(-Math.PI / 2, 0, a.wa)
    material.uniforms.uSize.value.set(t.w, t.d)
    material.uniforms.uAlpha.value = 0.55 * world.gridFloor * (a.wall === undefined ? 1 : wallRise(a.wall))
  })
  return (
    <mesh ref={mesh} material={material} scale={[t.w, t.d, 1]} renderOrder={4}>
      <planeGeometry />
    </mesh>
  )
}
