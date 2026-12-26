import { describe, expect, it } from 'vitest'
import { CATALOG, DEFS, geometryFor } from './catalog'
import { boxOf, canPlace, faceRoom, indexItems, onFloor, onTop, onWall, resizeItems, rotated, settle, squareTo, transformOf, viewAt, visibleWalls, withChildren } from './placement'
import { STUFF } from './stuff'
import { ROOM_TYPES, SIZES, starterRoom } from './starters'
import { cleanRoom } from './storage'
import { homeYaw, type Item, type Quarter } from './types'

const item = (def: string, id = def): Item => ({ id, def, v: 0, r: 0, x: 0, z: 0 })

describe('catalog', () => {
  it('has about forty unique items, each with a few colours', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(40)
    expect(new Set(CATALOG.map((d) => d.id)).size).toBe(CATALOG.length)
    for (const d of CATALOG) expect(d.variants.length, d.id).toBeGreaterThanOrEqual(3)
  })

  it('gives every corner a material and texture coordinates', () => {
    const layers = new Set(Object.values(STUFF).map((m) => m.layer))
    for (const d of CATALOG) {
      d.variants.forEach((_, v) => {
        const { uv, aSurf, position } = geometryFor(d.id, v).attributes
        expect(uv.count, d.id).toBe(position.count)
        expect(uv.array.every(Number.isFinite), d.id).toBe(true)
        for (let i = 0; i < aSurf.count; i++) if (!layers.has(aSurf.array[i * 4])) throw new Error(`${d.id} has no material at ${i}`)
      })
    }
  })

  it('builds clean geometry that stays inside its footprint', () => {
    for (const d of CATALOG) {
      const g = geometryFor(d.id, 0)
      const p = g.attributes.position.array
      expect(p.every(Number.isFinite), d.id).toBe(true)
      const b = g.boundingBox!
      const slack = d.kind === 'small' ? 0.16 : d.cat === 'plants' ? 0.3 : 0.06
      expect(b.max.x - b.min.x, `${d.id} width`).toBeLessThanOrEqual(d.size[0] + slack * 2)
      if (d.kind === 'wall') expect(b.min.z, `${d.id} back`).toBeGreaterThanOrEqual(-0.03)
      else {
        expect(b.max.z - b.min.z, `${d.id} depth`).toBeLessThanOrEqual(d.size[1] + slack * 2)
        expect(b.min.y, `${d.id} feet`).toBeGreaterThanOrEqual(-0.02)
        expect(b.min.y, `${d.id} feet`).toBeLessThanOrEqual(0.02)
      }
    }
  })
})

describe('starters', () => {
  for (const t of ROOM_TYPES) for (const s of SIZES) {
    it(`${t.id} ${s.id} has no overlaps`, () => {
      const room = starterRoom(t.id, s.id)
      for (const i of room.items) expect(canPlace(i, room.items, room.size), `${i.def} at ${i.x},${i.z}`).toBe(true)
    })
  }
})

describe('placement', () => {
  it('snaps to the grid and stays in the room', () => {
    const a = onFloor(item('sofa'), 1.2, -9, 'm', 1)
    expect([a.x, a.z]).toEqual([1, -3])
  })

  it('refuses overlaps and finds the nearest free spot', () => {
    const sofa = onFloor(item('sofa'), 0, -3, 'm')
    const chair = onFloor(item('chair'), 0, -3, 'm')
    expect(canPlace(chair, [sofa], 'm')).toBe(false)
    const free = settle(chair, [sofa], 'm', 3)!
    expect(canPlace(free, [sofa], 'm')).toBe(true)
    expect(settle(chair, [sofa], 'm', 0.5)).toBeNull()
  })

  it('lets furniture stand on rugs', () => {
    const rug = onFloor(item('rug'), 0, 0, 'm')
    expect(canPlace(onFloor(item('sofa'), 0, 0, 'm'), [rug], 'm')).toBe(true)
    expect(canPlace(onFloor(item('roundrug'), 0, 0, 'm'), [rug], 'm')).toBe(false)
  })

  it('sits small items on tops, and they follow when the parent turns', () => {
    const desk = { ...onFloor(item('desk'), 0, -3, 'm') }
    const mug = onTop(item('mug'), desk, 1.2, 0, 0)!
    const before = transformOf(mug, indexItems([desk, mug]), 'm')
    expect(before.y).toBeCloseTo(DEFS.desk.tops![0].y)
    const turned = { ...desk, r: 1 as Quarter }
    const after = transformOf(mug, indexItems([turned, mug]), 'm')
    expect(after.z).toBeCloseTo(desk.z - (before.x - desk.x))
    expect(onTop(item('tv'), onFloor(item('nightstand'), 0, 0, 'm'), 0, 0, 0)).toBeNull()
  })

  it('hangs wall items flush on every wall', () => {
    for (const k of [0, 1, 2, 3] as Quarter[]) {
      const w = onWall(item('window'), k, 0.6, 3, 'm')
      const b = boxOf(w, indexItems([w]), 'm')
      const edge = [b.z0, b.x0, b.z1, b.x1][k]
      expect(Math.abs(edge)).toBeCloseTo(4)
      expect(canPlace(w, [], 'm')).toBe(true)
    }
  })

  it('keeps deep wall items clear of tall furniture but lets posters hang behind', () => {
    const tall = onFloor(item('wardrobe'), 0, -4, 'm')
    expect(canPlace(onWall(item('wallshelf'), 0, 0, 3, 'm'), [tall], 'm')).toBe(false)
    expect(canPlace(onWall(item('poster'), 0, 0, 3, 'm'), [tall], 'm')).toBe(true)
  })

  it('keeps the two walls behind the room standing at any angle', () => {
    for (let deg = -720; deg <= 720; deg += 1) {
      const yaw = (deg * Math.PI) / 180
      // Standing walls are never far in front of the camera, and the squarest one always stands.
      for (const k of visibleWalls(viewAt(yaw))) expect(Math.cos(yaw - (k * Math.PI) / 2), `${deg}`).toBeGreaterThan(-0.001)
      expect(visibleWalls(viewAt(yaw)), `${deg}`).toContain(squareTo(yaw))
    }
    for (const q of [0, 1, 2, 3] as const) expect([viewAt(homeYaw(q)), squareTo(homeYaw(q))]).toEqual([q, q])
  })

  it('does not flicker between corners when resting side-on', () => {
    const side = Math.PI / 2
    expect(viewAt(side + 0.04, 0)).toBe(0)
    expect(viewAt(side - 0.04, 1)).toBe(1)
    expect(viewAt(side + 0.1, 0)).toBe(1)
    expect(viewAt(-0.04, 0)).toBe(0)
    expect(viewAt(Math.PI * 2 + 0.3, 0)).toBe(0)
  })

  it('remembers a free camera angle and ignores a broken one', () => {
    const room = starterRoom('living', 'm')
    expect(cleanRoom(room)).not.toHaveProperty('yaw')
    expect(cleanRoom({ ...room, yaw: 2, tilt: 1 })).toMatchObject({ yaw: 2, tilt: 1, view: 1 })
    expect(cleanRoom({ ...room, yaw: 'x', tilt: null })).not.toHaveProperty('tilt')
    expect(cleanRoom({ ...room, yaw: 1, tilt: 9 })!.tilt).toBeLessThan(Math.PI / 2)
  })

  it('turns new furniture away from the nearest visible wall', () => {
    expect(faceRoom(DEFS.sofa, 0, -3.5, 'm', 0)).toBe(0)
    expect(faceRoom(DEFS.sofa, -3.5, 0, 'm', 0)).toBe(1)
    expect(faceRoom(DEFS.sofa, 3.5, 0, 'm', 2)).toBe(3)
  })

  it('rotates in place or nudges to fit', () => {
    const bed = onFloor(item('doublebed'), -4, -4, 'm')
    const next = rotated(bed, [bed], 'm')!
    expect(next.r).toBe(1)
    expect(canPlace(next, [bed], 'm')).toBe(true)
  })

  it('resizes rooms without leaving anything outside', () => {
    for (const t of ROOM_TYPES) {
      const room = starterRoom(t.id, 'l')
      const small = resizeItems(room.items, 'l', 's', 0)
      for (const i of small.items) expect(canPlace(i, small.items, 's'), i.def).toBe(true)
      const back = resizeItems(small.items, 's', 'l', 0)
      expect(back.lost).toBe(0)
    }
  })

  it('collects everything stacked on an item', () => {
    const room = starterRoom('office', 'm')
    const desk = room.items.find((i) => i.def === 'desk')!
    expect(withChildren(desk.id, room.items).size).toBe(4)
  })
})
