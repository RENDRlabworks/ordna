import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group, Mesh, MeshBasicMaterial, RepeatWrapping, type Material, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { floorById, wallById, type Finish } from '../model/finishes'
import { q4, SLAB, TILES, WALL_H, WALL_T } from '../model/types'
import { useStore } from '../store'
import { wallRise, world, yawNow } from './director'
import { finishMaterial, GROUND_SPREAD, gridTexture, groundTexture, seamTexture, shadeMaterial } from './materials'
import { isTinted, kitFor, spanOf } from './surfaces'

const grids = new Map<string, Texture>()

function tiled(w: number, h: number): Texture {
  const key = `${w}:${h}`
  let t = grids.get(key)
  if (!t) {
    t = gridTexture.clone()
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(w, h)
    t.anisotropy = 4
    grids.set(key, t)
  }
  return t
}

/** The material for a finish spread over a given area, remade only when one of those changes. */
function useFinish(f: Finish, w: number, h: number) {
  const kit = kitFor(useThree((s) => s.gl))
  // Asked for on every render, so surfaces in use are never the ones cleared from memory.
  const map = kit.finish(f.surface)
  const span = spanOf(f.surface)
  const material = useMemo(() => finishMaterial(map, isTinted(f.surface) ? f.base : '#ffffff', [w / span, h / span]), [map, f, span, w, h])
  useEffect(() => () => material.dispose(), [material])
  return material
}

const flat = (m: Mesh | null) => m?.material as MeshBasicMaterial | undefined

/** Floor slab plus four walls. The two walls nearest the camera fold away, so it always reads as a cutaway. */
export function Shell() {
  const size = useStore((s) => s.room.size)
  const wall = wallById(useStore((s) => s.room.wall))
  const floor = floorById(useStore((s) => s.room.floor))
  const W = TILES[size]
  const outer = W + WALL_T * 2

  const slab = useMemo(() => new RoundedBoxGeometry(outer, SLAB, outer, 1, 0.02), [outer])
  const panel = useMemo(() => new RoundedBoxGeometry(outer, WALL_H, WALL_T, 1, 0.012), [outer])
  const wallSkin = useFinish(wall, W, WALL_H)
  const floorSkin = useFinish(floor, W, W)
  const grid = useRef<Mesh>(null)
  const under = useMemo(() => Object.assign(shadeMaterial(groundTexture), { opacity: 0.4 }), [])

  useFrame(() => {
    const g = flat(grid.current)
    if (g && grid.current) {
      g.opacity = world.gridFloor * 0.36
      grid.current.visible = world.gridFloor > 0.01
    }
  })

  return (
    <group>
      <mesh position={[0, -SLAB - 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[outer * GROUND_SPREAD, outer * GROUND_SPREAD, 1]} renderOrder={-50} material={under}>
        <planeGeometry />
      </mesh>
      <mesh geometry={slab} position={[0, -SLAB / 2 - 0.012, 0]} receiveShadow>
        <meshStandardMaterial color={floor.trim} roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={floorSkin}>
        <planeGeometry args={[W, W]} />
      </mesh>
      <mesh ref={grid} position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[W, W]} />
        <meshBasicMaterial key={size} map={tiled(W, W)} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      {[0, 1, 2, 3].map((k) => (
        <Wall key={k} k={k} W={W} panel={panel} finish={wall} skin={wallSkin} />
      ))}
    </group>
  )
}

function Wall({ k, W, panel, finish, skin }: { k: number; W: number; panel: RoundedBoxGeometry; finish: Finish; skin: Material }) {
  const group = useRef<Group>(null!)
  const grid = useRef<Mesh>(null!)
  const seams = useRef<(Mesh | null)[]>([])
  const inner = -W / 2
  const shades = useMemo(() => [0, 1, 2, 3].map(() => shadeMaterial(seamTexture)), [])

  useFrame(() => {
    const yaw = yawNow()
    const up = wallRise(k, yaw)
    group.current.visible = up > 0.01
    group.current.scale.y = Math.max(up, 0.001)
    const g = flat(grid.current)!
    g.opacity = world.gridWall * 0.26 * up
    grid.current.visible = g.opacity > 0.01
    // Seams darken only where the neighbouring wall is actually standing.
    const amount = [up, up, up * wallRise(q4(k + 1), yaw), up * wallRise(q4(k - 1), yaw)]
    seams.current.forEach((m, i) => {
      const mat = flat(m)
      if (mat) mat.opacity = amount[i] * (i === 0 ? 0.26 : 0.14)
    })
  })

  const seam = (i: number, position: [number, number, number], rotation: [number, number, number], w: number, h: number) => (
    <mesh ref={(m) => { seams.current[i] = m }} position={position} rotation={rotation} renderOrder={1} material={shades[i]}>
      <planeGeometry args={[w, h]} />
    </mesh>
  )

  return (
    <group rotation={[0, (k * Math.PI) / 2, 0]}>
      <group ref={group}>
        <mesh geometry={panel} position={[0, WALL_H / 2, inner - WALL_T / 2 - 0.004]} receiveShadow>
          <meshStandardMaterial color={finish.trim} roughness={0.85} />
        </mesh>
        <mesh position={[0, WALL_H / 2 - 0.03, inner]} receiveShadow material={skin}>
          <planeGeometry args={[W, WALL_H - 0.06]} />
        </mesh>
        <mesh position={[0, 0.1, inner + 0.02]} receiveShadow>
          <boxGeometry args={[W, 0.2, 0.04]} />
          <meshStandardMaterial color={finish.trim} roughness={0.5} />
        </mesh>
        <mesh ref={grid} position={[0, WALL_H / 2, inner + 0.012]} renderOrder={4}>
          <planeGeometry args={[W, WALL_H]} />
          <meshBasicMaterial key={W} map={tiled(W, WALL_H)} transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
        {seam(1, [0, 0.9, inner + 0.006], [0, 0, 0], W, 1.8)}
        {seam(2, [-W / 2 + 0.8, WALL_H / 2, inner + 0.007], [0, 0, -Math.PI / 2], WALL_H, 1.6)}
        {seam(3, [W / 2 - 0.8, WALL_H / 2, inner + 0.008], [0, 0, Math.PI / 2], WALL_H, 1.6)}
      </group>
      {seam(0, [0, 0.008, inner + 0.9], [-Math.PI / 2, 0, Math.PI], W, 1.8)}
    </group>
  )
}
