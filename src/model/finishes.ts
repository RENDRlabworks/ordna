import type { SurfaceName } from '../scene/surfaces'

export interface Finish {
  id: string
  name: string
  /** Base colour, also used for the cut edges of the room. */
  base: string
  /** Slightly deeper tone for skirting and rims. */
  trim: string
  /** How it is painted, see scene/surfaces.ts. */
  surface: SurfaceName
}

/** Lightens or darkens a hex colour by a share of the full range. */
function tone(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.max(0, Math.min(255, Math.round(c + amount * 255))))
  return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('')
}

/** Walls get skirting and cut edges in a slightly deeper tone of their own colour. */
const wall = (id: string, name: string, base: string, surface: SurfaceName = 'paint'): Finish => ({ id, name, base, surface, trim: tone(base, -0.055) })
const floor = (id: string, name: string, base: string, surface: SurfaceName): Finish => ({ id, name, base, surface, trim: tone(base, -0.13) })

export const WALLS: Finish[] = [
  wall('cream', 'Chalk', '#E9E3D7'),
  wall('dots', 'Limewash', '#D8CDBC', 'limewash'),
  wall('blush', 'Plaster', '#CFAF9B', 'plaster'),
  wall('lilac', 'Mushroom', '#B5A99B'),
  wall('sage', 'Lichen', '#A3A68F'),
  wall('sky', 'Slate', '#83919A'),
  wall('clay', 'Rust', '#A2644A'),
  wall('forest', 'Forest', '#485A4E'),
  wall('ink', 'Ink', '#3A4759'),
  wall('stripes', 'Pinstripe', '#E4DCCD', 'pinstripe'),
  wall('sprig', 'Grasscloth', '#C2B392', 'grasscloth'),
  wall('scallop', 'Oak slats', '#BD9669', 'slats'),
  wall('gingham', 'Zellige tile', '#DCD8CB', 'zellige'),
]

export const FLOORS: Finish[] = [
  floor('birch', 'Pale oak', '#D8C3A4', 'planks'),
  floor('oak', 'Natural oak', '#C29E72', 'planks'),
  floor('walnut', 'Smoked oak', '#7D5B43', 'planks'),
  floor('herringbone', 'Herringbone', '#C29D70', 'herringbone'),
  floor('checker', 'Marble check', '#DAD6CC', 'marblecheck'),
  floor('terracotta', 'Terracotta', '#B0755A', 'terracotta'),
  floor('concrete', 'Concrete', '#ABA69D', 'concrete'),
  floor('carpet', 'Sand wool', '#D2C4AD', 'wool'),
  floor('rosecarpet', 'Charcoal wool', '#66625C', 'wool'),
]

export const wallById = (id: string) => WALLS.find((f) => f.id === id) ?? WALLS[0]
export const floorById = (id: string) => FLOORS.find((f) => f.id === id) ?? FLOORS[0]
