import { C } from './palette'

/** What a part is made of. `layer` picks its texture, see scene/surfaces.ts. */
export interface Stuff {
  layer: number
  /** 0 is a mirror, 1 is chalk. */
  rough: number
  metal: number
  /** How deep the texture is pressed into the surface. */
  relief: number
  /** Texture repeats per floor tile. */
  scale: number
}

const stuff = (layer: number, rough: number, relief: number, scale: number, metal = 0): Stuff => ({ layer, rough, relief, scale, metal })

export const STUFF = {
  matte: stuff(0, 0.92, 0.08, 0.8),
  paper: stuff(0, 0.95, 0.12, 1.2),
  clay: stuff(0, 0.78, 0.45, 1.3),
  lacquer: stuff(0, 0.36, 0.05, 0.7),
  coat: stuff(0, 0.46, 0.35, 2, 0.2),
  wood: stuff(1, 0.5, 0.5, 0.5),
  cloth: stuff(2, 1, 0.4, 1.7),
  linen: stuff(2, 1, 0.3, 2.6),
  wool: stuff(3, 1, 0.6, 1.5),
  soil: stuff(3, 1, 1, 1.6),
  leather: stuff(4, 0.42, 0.6, 0.9),
  glaze: stuff(5, 0.17, 0.4, 1),
  glass: stuff(5, 0.07, 0, 0.5),
  stone: stuff(6, 0.42, 0.7, 0.6),
  marble: stuff(7, 0.17, 0.1, 0.42),
  metal: stuff(8, 0.27, 0.3, 0.9, 0.88),
  leaf: stuff(9, 0.4, 0.8, 1),
  fur: stuff(10, 0.95, 0.9, 1),
} satisfies Record<string, Stuff>

export type StuffName = keyof typeof STUFF

/** Honed stone and screens have colours of their own, so naming the colour is enough. */
export const MARBLE = '#E4E1DA'
export const TRAVERTINE = '#D3C5AE'
export const SCREEN = '#1E1D1C'

/** Some colours only ever mean one material. A part can still say otherwise. */
const BY_COLOR = new Map<string, StuffName>([
  [C.oak, 'wood'], [C.walnut, 'wood'], [C.smoked, 'wood'], [C.ash, 'wood'],
  [C.brass, 'metal'], [C.steel, 'metal'], [C.black, 'coat'], [C.tobacco, 'leather'], [C.soil, 'soil'],
  [MARBLE, 'marble'], [TRAVERTINE, 'stone'], ['#C4B59D', 'stone'], ['#C9BAA3', 'stone'], [SCREEN, 'glass'],
])
export const stuffOf = (color: string) => BY_COLOR.get(color)
