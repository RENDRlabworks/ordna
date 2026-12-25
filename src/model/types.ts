export type RoomType = 'bedroom' | 'living' | 'kitchen' | 'office'
export type RoomSize = 's' | 'm' | 'l'
/** Quarter turns. For walls: 0 back (-z), 1 left (-x), 2 front (+z), 3 right (+x). */
export type Quarter = 0 | 1 | 2 | 3

export interface Item {
  id: string
  def: string
  /** Colour variant index. */
  v: number
  /** Quarter turns. Relative to the parent when `on` is set, ignored for wall items. */
  r: Quarter
  /** Floor: world centre. On a top: centre in the parent's frame. Wall: x is the distance along the wall. */
  x: number
  z: number
  /** Id of the item this one sits on. */
  on?: string
  /** Wall items only: which wall, and the height of the centre. */
  wall?: Quarter
  h?: number
}

export interface Room {
  id: string
  name: string
  type: RoomType
  size: RoomSize
  wall: string
  floor: string
  items: Item[]
  view: Quarter
  night: boolean
  createdAt: number
  updatedAt: number
}

export interface SavedRoom extends Room {
  thumb: string
}

export const TILES: Record<RoomSize, number> = { s: 6, m: 8, l: 10 }
export const WALL_H = 5.2
export const WALL_T = 0.16
export const SLAB = 0.26

export const uid = () => Math.random().toString(36).slice(2, 10)
export const q4 = (n: number) => (((n % 4) + 4) % 4) as Quarter
