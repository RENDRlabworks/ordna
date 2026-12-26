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
  /** Which corner is at the back: walls `view` and `view + 1` are standing. */
  view: Quarter
  /** Camera angle round the room and above it, in radians. Missing until the room has been spun by hand. */
  yaw?: number
  tilt?: number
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

/** The classic isometric look, and how far the camera may lean either side of it. */
export const HOME_TILT = (35 * Math.PI) / 180
export const TILTS = [(9 * Math.PI) / 180, (89 * Math.PI) / 180] as const
export const homeYaw = (view: Quarter) => Math.PI / 4 + (view * Math.PI) / 2
export const clampTilt = (t: number) => Math.min(TILTS[1], Math.max(TILTS[0], t))

export const uid = () => Math.random().toString(36).slice(2, 10)
export const q4 = (n: number) => (((n % 4) + 4) % 4) as Quarter
