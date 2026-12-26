import { useThree } from '@react-three/fiber'
import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import type { Group, Mesh, Sprite } from 'three'
import { DEFS, geometryFor } from '../model/catalog'
import type { Item } from '../model/types'
import { useStore } from '../store'
import { actors, displayItems, parts } from './director'
import { blobTexture, furnitureMaterial, HALO, haloTexture, outlines, shadeMaterial } from './materials'
import { kitFor } from './surfaces'

/** All furniture, including pieces that are still shrinking away after being removed. */
export function Pieces() {
  useStore((s) => s.room.items)
  useStore((s) => s.drag)
  const selected = useStore((s) => s.selected)
  const shown = useRef(new Map<string, Item>())
  const now = displayItems()
  const next = new Map(now.map((i) => [i.id, i]))
  for (const [id, item] of shown.current) if (!next.has(id) && actors.has(id)) next.set(id, item)
  shown.current = next
  return [...next.values()].map((i) => <Piece key={i.id} id={i.id} def={i.def} v={i.v} selected={selected === i.id} />)
}

const Piece = memo(function Piece({ id, def: defId, v, selected }: { id: string; def: string; v: number; selected: boolean }) {
  const def = DEFS[defId]
  const geometry = geometryFor(defId, v)
  const gl = useThree((s) => s.gl)
  const material = useMemo(() => furnitureMaterial(kitFor(gl)), [gl])
  const shade = useMemo(() => shadeMaterial(blobTexture), [])
  const glows = useMemo(() => [...(def.emitters ?? []).filter((e) => e.halo).map((e) => ({ ...e, seq: -1 })), ...(def.sparks?.(v) ?? [])], [def, v])
  const group = useRef<Group>(null!)
  const mesh = useRef<Mesh>(null!)
  const blob = useRef<Mesh>(null)
  const halos = useRef<Sprite[]>([])
  const grounded = def.kind === 'floor' || def.kind === 'small'

  useLayoutEffect(() => {
    parts.set(id, { group: group.current, mesh: mesh.current, blob: blob.current, halos: halos.current.filter(Boolean) })
    return () => {
      parts.delete(id)
      material.dispose()
      shade.dispose()
    }
  }, [id, material, shade])

  return (
    <>
      <group ref={group} visible={false} dispose={null}>
        <mesh ref={mesh} geometry={geometry} material={material} castShadow={def.kind !== 'rug'} receiveShadow userData={{ id }} />
        {glows.map((e, i) => (
          <sprite key={i} ref={(s) => { if (s) halos.current[i] = s }} position={e.at} scale={[e.halo * 2, e.halo * 2, 1]} renderOrder={30} visible={false} userData={{ seq: e.seq }}>
            <spriteMaterial map={haloTexture} color={e.color} opacity={0} {...HALO} />
          </sprite>
        ))}
        {selected && (
          <>
            {outlines.map((m, i) => <mesh key={i} geometry={geometry} material={m} renderOrder={50 + i} />)}
          </>
        )}
      </group>
      {grounded && (
        <mesh ref={blob} visible={false} renderOrder={3} material={shade} userData={{ w: def.size[0] * 1.3 + 0.1, d: def.size[1] * 1.3 + 0.1, dark: def.kind === 'small' ? 0.32 : 0.4 }}>
          <planeGeometry />
        </mesh>
      )}
    </>
  )
})
