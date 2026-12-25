import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { floorById, paintFinish, wallById, type Finish } from '../model/finishes'
import { q4, SLAB, TILES, WALL_H, WALL_T } from '../model/types'
import { useStore } from '../store'
import { wallRise, world, yawNow } from './director'
import { GROUND_SPREAD, gridTexture, groundTexture, seamTexture, shadeMaterial } from './materials'

const textures = new Map<string, Texture>()

function finishTexture(f: Finish, w: number, h: number): Texture | null {
  if (!f.draw) return null
  const key = `${f.id}:${w}:${h}`
  let t = textures.get(key)
  if (!t) {
    t = new CanvasTexture(paintFinish(f, (f.tiles ?? 1) > 2 ? 1024 : 512))
    t.colorSpace = SRGBColorSpace
    t.wrapS = t.wrapT = RepeatWrapping
    t.anisotropy = 8
    t.repeat.set(w / (f.tiles ?? 1), h / (f.tiles ?? 1))
    textures.set(key, t)
  }
  return t
}

function tiled(w: number, h: number): Texture {
  const key = `grid:${w}:${h}`
  let t = textures.get(key)
  if (!t) {
    t = gridTexture.clone()
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(w, h)
    t.anisotropy = 4
    textures.set(key, t)
  }
  return t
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
  const wallMap = finishTexture(wall, W, WALL_H)
  const floorMap = finishTexture(floor, W, W)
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
        <meshLambertMaterial color={floor.trim} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, W]} />
        <meshLambertMaterial key={floor.id + size} map={floorMap} color={floorMap ? '#ffffff' : floor.base} />
      </mesh>
      <mesh ref={grid} position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[W, W]} />
        <meshBasicMaterial key={size} map={tiled(W, W)} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      {[0, 1, 2, 3].map((k) => (
        <Wall key={k} k={k} W={W} panel={panel} finish={wall} map={wallMap} />
      ))}
    </group>
  )
}

function Wall({ k, W, panel, finish, map }: { k: number; W: number; panel: RoundedBoxGeometry; finish: Finish; map: Texture | null }) {
  const group = useRef<Group>(null!)
  const grid = useRef<Mesh>(null!)
  const seams = useRef<(Mesh | null)[]>([])
  const inner = -W / 2
  const material = useMemo(() => new MeshLambertMaterial(), [])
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
        <mesh geometry={panel} position={[0, WALL_H / 2, inner - WALL_T / 2 - 0.004]} material={material} material-color={finish.trim} receiveShadow />
        <mesh position={[0, WALL_H / 2 - 0.03, inner]} receiveShadow>
          <planeGeometry args={[W, WALL_H - 0.06]} />
          <meshLambertMaterial key={finish.id + W} map={map} color={map ? '#ffffff' : finish.base} />
        </mesh>
        <mesh position={[0, 0.1, inner + 0.02]} receiveShadow>
          <boxGeometry args={[W, 0.2, 0.04]} />
          <meshLambertMaterial color={finish.trim} />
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
