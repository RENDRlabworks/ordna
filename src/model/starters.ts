import { DEFS } from './catalog'
import { onWall } from './placement'
import { TILES, uid, type Item, type Quarter, type Room, type RoomSize, type RoomType } from './types'

export const ROOM_TYPES: { id: RoomType; name: string; note: string }[] = [
  { id: 'bedroom', name: 'Bedroom', note: 'Bed, lamp, soft rug' },
  { id: 'living', name: 'Living room', note: 'Sofa, shelves, TV' },
  { id: 'kitchen', name: 'Kitchen', note: 'Counters and a table' },
  { id: 'office', name: 'Office', note: 'Desk, screen, books' },
]

export const SIZES: { id: RoomSize; name: string; note: string }[] = [
  { id: 's', name: 'Small', note: '6 by 6' },
  { id: 'm', name: 'Medium', note: '8 by 8' },
  { id: 'l', name: 'Large', note: '10 by 10' },
]

/**
 * Lays out pieces from the back corner. `a` runs along the back wall and `b`
 * along the left wall, both measured in tiles from the corner to the near edge
 * of the piece.
 */
function layout(size: RoomSize) {
  const W = TILES[size]
  const items: Item[] = []
  const push = (i: Item) => { items.push(i); return i.id }
  return {
    W,
    items,
    floor(def: string, a: number, b: number, r: Quarter = 0, v = 0) {
      const [w, d] = DEFS[def].size
      const [sw, sd] = r % 2 ? [d, w] : [w, d]
      return push({ id: uid(), def, v, r, x: -W / 2 + a + sw / 2, z: -W / 2 + b + sd / 2 })
    },
    on(parent: string, def: string, x: number, z: number, v = 0, r: Quarter = 0) {
      return push({ id: uid(), def, v, r, x, z, on: parent })
    },
    /** `a` is the distance from the corner to the near edge. */
    wall(def: string, wall: 0 | 1, a: number, v = 0, h = DEFS[def].hang ?? 3) {
      const w = DEFS[def].size[0]
      const u = wall === 0 ? -W / 2 + a + w / 2 : W / 2 - a - w / 2
      return push(onWall({ id: uid(), def, v, r: 0, x: 0, z: 0 }, wall, u, h, size))
    },
  }
}

const BUILD: Record<RoomType, (size: RoomSize) => { wall: string; floor: string; items: Item[] }> = {
  bedroom(size) {
    const L = layout(size)
    const roomy = size !== 's'
    const at = roomy ? 2 : 1
    L.floor('rug', at - 0.5, 1.5, 0, 3)
    L.floor('doublebed', at, 0, 0, 0)
    const left = L.floor('nightstand', at - 1, 0, 0, 2)
    L.on(left, 'tablelamp', -0.25, -0.25, 3)
    const right = L.floor('nightstand', at + 3, 0, 0, 2)
    L.on(right, 'mushroom', 0.25, -0.25, 0)
    L.on(right, 'books', -0.25, 0.25, 0)
    L.wall('frames', 0, at + 0.5, 2, 3.2)
    L.wall('window', 1, roomy ? 2.5 : 2, 2)
    if (roomy) {
      L.floor('figtree', 0, 0.5, 0, 0)
      L.floor('lantern', 0.5, 6, 0, 0)
    }
    if (size === 'l') {
      const d = L.floor('dresser', 0, 7.5, 1, 0)
      L.on(d, 'flowers', 0.25, -0.25, 0)
    }
    return { wall: 'dots', floor: 'oak', items: L.items }
  },
  living(size) {
    const L = layout(size)
    const roomy = size !== 's'
    L.floor('rug', roomy ? 2 : 1, 1.5, 0, 0)
    L.floor('sofa', roomy ? 2 : 1, 0, 0, 3)
    const low = L.floor('coffeetable', roomy ? 3 : 2, 2.5, 0, 1)
    L.on(low, 'books', -0.5, 0, 1)
    L.floor('floorlamp', roomy ? 6 : 5, 0, 0, 0)
    const media = L.floor('sideboard', 0, roomy ? 3 : 2.5, 1, 2)
    L.on(media, 'tv', 0, -0.25, 0)
    L.wall('poster', 0, roomy ? 2.5 : 1.5, 1, 3.3)
    L.wall('poster', 0, roomy ? 4 : 3, 0, 3.3)
    if (roomy) L.floor('monstera', 0.5, 0.5, 0, 2)
    if (size === 'l') L.floor('armchair', 7.5, 0, 0, 0)
    return { wall: 'sage', floor: 'herringbone', items: L.items }
  },
  kitchen(size) {
    const L = layout(size)
    const roomy = size !== 's'
    const at = roomy ? 1 : 0
    if (roomy) L.floor('fridge', 0, 0, 0, 0)
    else L.floor('fridge', 0, 5, 1, 0)
    const c = L.floor('counter', at, 0, 0, 0)
    L.floor('stove', at + 2, 0, 0, 0)
    L.floor('sinkunit', at + 3, 0, 0, 0)
    L.on(c, 'kettle', -0.25, -0.25, 0)
    L.wall('wallcabinet', 0, at, 0)
    const shelf = L.wall('wallshelf', 0, at + 3, 0, 3.4)
    L.on(shelf, 'mug', -0.5, 0.4, 0)
    L.on(shelf, 'mug', 0, 0.4, 1)
    L.on(shelf, 'succulent', 0.5, 0.4, 0)
    const t = L.floor('roundtable', roomy ? 3 : 2.5, roomy ? 4 : 3, 0, 1)
    L.on(t, 'flowers', 0, 0, 1)
    L.floor('chair', roomy ? 2 : 1.5, roomy ? 4.5 : 3.5, 1, 1)
    L.floor('chair', roomy ? 5 : 4.5, roomy ? 4.5 : 3.5, 3, 1)
    L.wall('window', 1, roomy ? 3 : 2, 2)
    if (roomy) L.wall('sconce', 1, 5.5, 1, 3.2)
    return { wall: 'gingham', floor: 'checker', items: L.items }
  },
  office(size) {
    const L = layout(size)
    const roomy = size !== 's'
    const desk = L.floor('desk', roomy ? 2 : 1.5, 0, 0, 2)
    L.on(desk, 'monitor', 0, -0.7, 0)
    L.on(desk, 'desklamp', -1.25, -0.7, 1)
    L.on(desk, 'mug', 0.75, -0.2, 0)
    L.floor('deskchair', roomy ? 3 : 2.5, 2, 2, 1)
    L.floor('bookshelf', 0, roomy ? 2 : 1.5, 1, 2)
    L.wall('poster', 0, roomy ? 5.5 : 4.75, 1)
    if (roomy) {
      L.floor('figtree', 6.5, 0.5, 0, 0)
      L.floor('floorlamp', 0.5, 6.5, 0, 1)
    }
    L.wall('window', 1, roomy ? 4.5 : 3.75, 2)
    if (size === 'l') L.floor('roundrug', 3, 4, 0, 0)
    return { wall: 'ink', floor: 'birch', items: L.items }
  },
}

export function starterRoom(type: RoomType, size: RoomSize): Room {
  const now = Date.now()
  return { id: uid(), name: ROOM_TYPES.find((t) => t.id === type)!.name, type, size, view: 0, night: false, createdAt: now, updatedAt: now, ...BUILD[type](size) }
}
