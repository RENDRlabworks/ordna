import type { BufferGeometry } from 'three'
import { Builder } from './builder'
import { AMBER, C, WARM } from './palette'
import { MARBLE, SCREEN, TRAVERTINE } from './stuff'

export type Category =
  | 'seating' | 'beds' | 'tables' | 'storage' | 'lights' | 'plants' | 'wall' | 'kitchen' | 'small' | 'rugs'

export type Kind = 'floor' | 'rug' | 'small' | 'wall'
export type GlowKind = 'lamp' | 'string' | 'screen'

/** a: main material, b: accent, c: frame or metal. */
export interface Variant {
  name: string
  a: string
  b: string
  c: string
}

export interface Top {
  x: number
  z: number
  w: number
  d: number
  y: number
}

export interface Emitter {
  at: [number, number, number]
  color: string
  /** Strength when a real light is assigned. */
  power: number
  reach: number
  /** Radius of the soft halo around the source. */
  halo: number
}

/** A halo without a real light behind it, such as one bulb on a string. */
export interface Spark {
  at: [number, number, number]
  color: string
  halo: number
  /** 0 to 1: when in the switch-on sequence it appears. */
  seq: number
}

export interface ItemDef {
  id: string
  name: string
  cat: Category
  kind: Kind
  /** Footprint in tiles: width and depth, or width and height for wall items. */
  size: [number, number]
  height: number
  /** How far a wall item sticks out. */
  depth?: number
  /** Preferred centre height for wall items. */
  hang?: number
  variants: Variant[]
  tops?: Top[]
  glow?: GlowKind
  emitters?: Emitter[]
  sparks?: (n: number) => Spark[]
  build: (b: Builder, p: Variant, n: number) => void
}

const v = (name: string, a: string, b: string, c: string): Variant => ({ name, a, b, c })

/** Four slim round legs that taper towards the floor. */
const legs = (b: Builder, w: number, d: number, h: number, z: number, color: string, r = 0.035) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(r, r * 0.65, h, (sx * w) / 2, 0, z + (sz * d) / 2, color, { r: 0.004 })
}

/** Dark reveal behind a set of fronts, which draws the thin shadow line between them. */
const reveal = (b: Builder, w: number, h: number, x: number, y: number, z: number) =>
  b.box(w, h, 0.02, x, y, z, C.soot, { r: 0, m: 'matte' })

const lamp = (at: [number, number, number], power = 9, reach = 6, halo = 1.3): Emitter => ({ at, color: WARM, power, reach, halo })
const SHADE = { glow: '#F2B984', power: 0.8, m: 'linen' } as const
const INSIDE = { glow: '#FFE0B8', power: 1.15, m: 'linen' } as const

const seating: ItemDef[] = [
  {
    id: 'sofa', name: 'Sofa', cat: 'seating', kind: 'floor', size: [4, 2], height: 1.4,
    variants: [v('Olive', C.olive, C.linen, C.black), v('Tobacco', C.tobacco, C.bone, C.black), v('Ink', C.ink, C.flax, C.black), v('Linen', C.linen, C.rust, C.smoked)],
    tops: [{ x: 0, z: 0.1, w: 3, d: 1, y: 0.78 }],
    build: (b, p) => {
      b.use('cloth')
      for (const s of [-1, 1]) for (const z of [-0.7, 0.6]) b.box(0.05, 0.2, 0.05, s * 1.72, 0, z, p.c, { r: 0 })
      b.box(3.5, 0.05, 1.4, 0, 0.17, -0.05, p.c, { r: 0 })
      b.box(3.82, 0.3, 1.74, 0, 0.21, -0.06, p.a, { r: 0.05 })
      b.box(3.82, 0.8, 0.26, 0, 0.32, -0.8, p.a, { r: 0.06 })
      for (const s of [-1, 1]) {
        b.box(0.26, 0.6, 1.74, s * 1.78, 0.32, -0.06, p.a, { r: 0.06 })
        b.box(1.63, 0.27, 1.4, s * 0.82, 0.51, 0.1, p.a, { r: 0.075 })
        b.box(1.58, 0.62, 0.26, s * 0.81, 0.76, -0.52, p.a, { r: 0.1, rx: -0.17 })
      }
      b.box(0.92, 0.38, 0.17, -1.05, 0.78, -0.27, p.b, { r: 0.075, rx: -0.32, ry: 0.06 })
    },
  },
  {
    id: 'armchair', name: 'Armchair', cat: 'seating', kind: 'floor', size: [2, 2], height: 1.65,
    variants: [v('Tobacco', C.tobacco, C.tobacco, C.smoked), v('Olive', C.olive, C.olive, C.oak), v('Charcoal', C.graphite, C.graphite, C.oak), v('Linen', C.linen, C.linen, C.walnut)],
    tops: [{ x: 0, z: 0.1, w: 1, d: 1, y: 0.8 }],
    build: (b, p) => {
      b.use('cloth')
      for (const s of [-1, 1]) {
        const x = s * 0.78
        b.box(0.065, 1.05, 0.065, x, 0, 0.6, p.c)
        b.box(0.065, 0.92, 0.065, x, 0, -0.58, p.c)
        b.box(0.13, 0.05, 1.46, x, 0.98, 0.02, p.c, { rx: -0.09 })
        b.box(0.045, 0.07, 1.16, x, 0.42, 0.01, p.c, { r: 0.01 })
      }
      b.box(1.52, 0.07, 0.045, 0, 0.44, 0.59, p.c, { r: 0.01 })
      b.box(1.52, 0.07, 0.045, 0, 0.36, -0.57, p.c, { r: 0.01 })
      b.box(1.4, 0.23, 1.3, 0, 0.52, 0.06, p.a, { r: 0.075, rx: -0.09 })
      b.box(1.4, 0.98, 0.21, 0, 0.66, -0.58, p.a, { r: 0.075, rx: -0.3 })
      b.box(1.1, 0.26, 0.15, 0, 1.28, -0.58, p.b, { r: 0.065, rx: -0.3 })
    },
  },
  {
    id: 'chair', name: 'Dining chair', cat: 'seating', kind: 'floor', size: [1, 1], height: 1.6,
    variants: [v('Oak', C.oak, C.linen, C.oak), v('Black', C.black, C.tobacco, C.black), v('Walnut', C.walnut, C.bone, C.walnut), v('Oak and ink', C.oak, C.ink, C.oak)],
    tops: [{ x: 0, z: 0.1, w: 0.5, d: 0.5, y: 0.96 }],
    build: (b, p) => {
      b.use('cloth')
      b.box(0.84, 0.06, 0.8, 0, 0.83, 0.02, p.c, { r: 0.025 })
      b.box(0.74, 0.07, 0.7, 0, 0.885, 0.03, p.b, { r: 0.03 })
      for (const s of [-1, 1]) {
        b.bar([s * 0.35, 0.86, 0.35], [s * 0.4, 0, 0.4], 0.032, p.c)
        b.bar([s * 0.34, 0.86, -0.3], [s * 0.4, 0, -0.41], 0.032, p.c)
        b.bar([s * 0.34, 0.86, -0.3], [s * 0.35, 1.52, -0.35], 0.028, p.c)
      }
      b.rod([[-0.44, 1.5, -0.14], [-0.38, 1.52, -0.32], [-0.2, 1.54, -0.43], [0, 1.54, -0.46], [0.2, 1.54, -0.43], [0.38, 1.52, -0.32], [0.44, 1.5, -0.14]], 0.04, p.a, { seg: 28 })
    },
  },
  {
    id: 'deskchair', name: 'Desk chair', cat: 'seating', kind: 'floor', size: [1, 1], height: 1.9,
    variants: [v('Ink', C.ink, '#2C3747', C.steel), v('Tobacco', C.tobacco, '#7D4F31', C.steel), v('Bone', C.bone, C.flax, C.steel), v('Black', C.black, '#22201E', C.steel)],
    tops: [{ x: 0, z: 0.05, w: 0.5, d: 0.5, y: 0.91 }],
    build: (b, p) => {
      b.use('leather')
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3
        const [x, z] = [Math.sin(a) * 0.42, Math.cos(a) * 0.42]
        b.bar([0, 0.19, 0], [x, 0.12, z], 0.024, p.c)
        b.ball(0.05, x, 0.05, z, C.soot, { m: 'coat' })
      }
      b.cyl(0.03, 0.045, 0.66, 0, 0.15, 0, p.c)
      b.box(0.84, 0.1, 0.8, 0, 0.8, 0.04, p.a, { r: 0.045, m: 'leather' })
      const lean = 0.14
      b.box(0.8, 0.9, 0.08, 0, 0.98, -0.4, p.a, { r: 0.036, rx: -lean, m: 'leather' })
      for (const u of [-0.3, -0.15, 0, 0.15, 0.3]) {
        b.box(0.76, 0.012, 0.01, 0, 1.424 + u * Math.cos(lean), -0.4 - u * Math.sin(lean) + 0.041, p.b, { r: 0, rx: -lean })
      }
      for (const s of [-1, 1]) {
        b.rod([[s * 0.42, 0.84, 0.16], [s * 0.49, 1.06, 0.2], [s * 0.49, 1.17, 0.12], [s * 0.48, 1.18, -0.16], [s * 0.4, 1.2, -0.38]], 0.02, p.c, { seg: 18 })
      }
    },
  },
  {
    id: 'stool', name: 'Stool', cat: 'seating', kind: 'floor', size: [1, 1], height: 1.2,
    variants: [v('Oak', C.oak, C.oak, C.oak), v('Black', C.black, C.black, C.black), v('Walnut', C.walnut, C.walnut, C.black)],
    tops: [{ x: 0, z: 0, w: 0.5, d: 0.5, y: 1.2 }],
    build: (b, p) => {
      b.cyl(0.4, 0.37, 0.08, 0, 1.12, 0, p.a, { r: 0.02 })
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5
        b.bar([Math.sin(a) * 0.27, 1.13, Math.cos(a) * 0.27], [Math.sin(a) * 0.39, 0, Math.cos(a) * 0.39], 0.03, p.c)
      }
      b.ring(0.345, 0.012, 0, 0.42, 0, p.c === C.oak ? C.brass : p.c, { rx: Math.PI / 2 })
    },
  },
  {
    id: 'pouf', name: 'Pouf', cat: 'seating', kind: 'floor', size: [1, 1], height: 0.62,
    variants: [v('Ochre', C.ochre, '#A67C39', C.oak), v('Tobacco', C.tobacco, '#7D4F31', C.oak), v('Lichen', C.lichen, C.olive, C.oak), v('Bone', C.bone, C.flax, C.oak)],
    tops: [{ x: 0, z: 0, w: 0.5, d: 0.5, y: 0.6 }],
    build: (b, p) => {
      b.use('wool')
      b.lathe([[0, 0], [0.43, 0], [0.47, 0.05], [0.485, 0.3], [0.47, 0.53], [0.42, 0.59], [0, 0.61]], 0, 0, 0, p.a, { seg: 40, crease: 1.2 })
      b.ring(0.462, 0.012, 0, 0.55, 0, p.b, { rx: Math.PI / 2, seg: 40 })
      b.ring(0.462, 0.012, 0, 0.05, 0, p.b, { rx: Math.PI / 2, seg: 40 })
    },
  },
]

const beds: ItemDef[] = [
  {
    id: 'doublebed', name: 'Double bed', cat: 'beds', kind: 'floor', size: [3, 4], height: 1.55,
    variants: [v('Rust', C.rust, C.bone, C.walnut), v('Olive', C.olive, C.chalk, C.oak), v('Ink', C.ink, C.linen, C.smoked), v('Charcoal', C.graphite, C.chalk, C.black)],
    tops: [{ x: 0, z: 0.5, w: 2, d: 2, y: 0.96 }],
    build: (b, p) => {
      b.use('linen')
      b.box(2.3, 0.24, 3.2, 0, 0, 0, C.soot, { r: 0, m: 'matte' })
      b.box(2.92, 0.16, 3.84, 0, 0.24, 0.02, p.c)
      b.box(2.92, 1.5, 0.1, 0, 0.05, -1.92, p.c)
      b.box(2.66, 0.36, 3.6, 0, 0.4, 0.04, C.chalk, { r: 0.07 })
      b.box(2.78, 0.3, 2.62, 0, 0.6, 0.57, p.b, { r: 0.09 })
      b.box(2.8, 0.1, 0.5, 0, 0.87, -0.55, C.chalk, { r: 0.045 })
      for (const s of [-1, 1]) {
        b.box(1.2, 0.24, 0.62, s * 0.66, 0.84, -1.55, C.chalk, { r: 0.1, rx: -0.85 })
        b.box(1.14, 0.22, 0.58, s * 0.65, 0.82, -1.24, p.b, { r: 0.1, rx: -0.6 })
      }
      b.box(2.84, 0.315, 0.86, 0, 0.61, 1.2, p.a, { r: 0.09, m: 'wool' })
    },
  },
  {
    id: 'singlebed', name: 'Single bed', cat: 'beds', kind: 'floor', size: [2, 4], height: 1.4,
    variants: [v('Slate', C.slate, C.chalk, C.oak), v('Ochre', C.ochre, C.bone, C.walnut), v('Oxblood', C.oxblood, C.bone, C.smoked), v('Forest', C.forest, C.linen, C.black)],
    tops: [{ x: 0, z: 0.5, w: 1.5, d: 2, y: 0.94 }],
    build: (b, p) => {
      b.use('linen')
      for (const s of [-1, 1]) for (const z of [-1.88, 1.88]) b.box(0.08, z < 0 ? 1.4 : 0.62, 0.08, s * 0.9, 0, z, p.c)
      b.box(1.74, 0.42, 0.045, 0, 0.92, -1.88, p.c, { r: 0.012 })
      for (const s of [-1, 1]) b.box(0.05, 0.18, 3.7, s * 0.9, 0.28, 0, p.c, { r: 0.01 })
      b.box(1.74, 0.18, 0.05, 0, 0.28, 1.88, p.c, { r: 0.01 })
      b.box(1.72, 0.34, 3.62, 0, 0.36, 0, C.chalk, { r: 0.07 })
      b.box(1.8, 0.28, 2.5, 0, 0.57, 0.52, p.b, { r: 0.085 })
      b.box(1.81, 0.1, 0.44, 0, 0.82, -0.56, C.chalk, { r: 0.045 })
      b.box(1.3, 0.22, 0.6, 0, 0.78, -1.42, p.b, { r: 0.1, rx: -0.55 })
      b.box(1.85, 0.295, 0.78, 0, 0.58, 1.22, p.a, { r: 0.085, m: 'wool' })
    },
  },
]

const tables: ItemDef[] = [
  {
    id: 'desk', name: 'Desk', cat: 'tables', kind: 'floor', size: [3, 2], height: 1.52,
    variants: [v('Oak', C.oak, C.oak, C.black), v('Chalk', C.chalk, C.chalk, C.oak), v('Walnut', C.walnut, C.walnut, C.black), v('Black', C.black, C.black, C.brass)],
    tops: [{ x: 0, z: -0.2, w: 3, d: 1.5, y: 1.52 }],
    build: (b, p) => {
      b.box(2.94, 0.06, 1.5, 0, 1.46, -0.2, p.a)
      b.box(2.5, 0.2, 1.2, 0, 1.26, -0.22, p.b, { r: 0.01 })
      reveal(b, 2.46, 0.18, 0, 1.265, 0.375)
      for (const s of [-1, 1]) {
        b.box(1.215, 0.165, 0.03, s * 0.615, 1.27, 0.392, p.b, { r: 0.006 })
        b.box(0.24, 0.018, 0.03, s * 0.615, 1.35, 0.415, p.c, { r: 0 })
        for (const z of [-0.86, 0.46]) b.bar([s * 1.3, 1.46, z + (z < 0 ? 0.06 : -0.06)], [s * 1.38, 0, z], 0.034, p.c)
      }
    },
  },
  {
    id: 'longtable', name: 'Long table', cat: 'tables', kind: 'floor', size: [4, 2], height: 1.5,
    variants: [v('Oak', C.oak, C.oak, C.oak), v('Chalk', C.chalk, C.chalk, C.black), v('Walnut', C.walnut, C.walnut, C.walnut), v('Black', C.black, C.black, C.black)],
    tops: [{ x: 0, z: 0, w: 4, d: 1.5, y: 1.5 }],
    build: (b, p) => {
      b.box(3.9, 0.075, 1.72, 0, 1.425, 0, p.a, { r: 0.025 })
      for (const s of [-1, 1]) {
        b.bar([s * 1.45, 1.43, 0.5], [s * 1.56, 0, 0.66], 0.05, p.c)
        b.bar([s * 1.45, 1.43, -0.5], [s * 1.56, 0, -0.66], 0.05, p.c)
        b.box(0.05, 0.09, 1.12, s * 1.46, 1.3, 0, p.c, { r: 0.01 })
      }
      b.box(2.9, 0.09, 0.05, 0, 1.3, 0, p.c, { r: 0.01 })
    },
  },
  {
    id: 'roundtable', name: 'Round table', cat: 'tables', kind: 'floor', size: [2, 2], height: 1.5,
    variants: [v('Oak', C.oak, C.oak, C.oak), v('Marble', MARBLE, MARBLE, C.black), v('Walnut', C.walnut, C.walnut, C.walnut), v('Black', C.black, C.black, C.black)],
    tops: [{ x: 0, z: 0, w: 1.5, d: 1.5, y: 1.5 }],
    build: (b, p) => {
      b.cyl(0.97, 0.94, 0.065, 0, 1.435, 0, p.a, { r: 0.018, seg: 56 })
      b.lathe([[0, 0], [0.48, 0], [0.48, 0.025], [0.24, 0.09], [0.11, 0.26], [0.075, 0.6], [0.075, 1.0], [0.12, 1.28], [0.24, 1.44], [0, 1.44]], 0, 0, 0, p.c, { seg: 32, crease: 0.9 })
    },
  },
  {
    id: 'coffeetable', name: 'Coffee table', cat: 'tables', kind: 'floor', size: [2, 1], height: 0.66,
    variants: [v('Travertine', TRAVERTINE, '#C4B59D', '#C9BAA3'), v('Walnut', C.walnut, C.walnut, C.walnut), v('Black', C.black, C.black, C.black)],
    tops: [{ x: 0, z: 0, w: 2, d: 1, y: 0.66 }],
    build: (b, p) => {
      b.box(1.94, 0.1, 0.96, 0, 0.56, 0, p.a, { r: 0.016 })
      for (const s of [-1, 1]) b.box(0.34, 0.56, 0.74, s * 0.6, 0, 0, p.c, { r: 0.012 })
    },
  },
  {
    id: 'nightstand', name: 'Bedside table', cat: 'tables', kind: 'floor', size: [1, 1], height: 1.05,
    variants: [v('Oak', C.oak, C.oak, C.black), v('Chalk', C.chalk, C.chalk, C.brass), v('Walnut', C.walnut, C.walnut, C.black), v('Olive', C.olive, C.olive, C.brass)],
    tops: [{ x: 0, z: 0, w: 1, d: 1, y: 1.05 }],
    build: (b, p) => {
      b.box(0.92, 0.045, 0.88, 0, 1.005, -0.02, p.a, { r: 0.01 })
      b.box(0.92, 0.045, 0.88, 0, 0.38, -0.02, p.a, { r: 0.01 })
      for (const s of [-1, 1]) b.box(0.045, 0.6, 0.88, s * 0.4375, 0.415, -0.02, p.a, { r: 0.008 })
      b.box(0.86, 0.6, 0.03, 0, 0.415, -0.43, p.a, { r: 0 })
      b.box(0.8, 0.25, 0.76, 0, 0.74, 0.01, p.b, { r: 0.008 })
      b.box(0.2, 0.018, 0.03, 0, 0.94, 0.4, p.c, { r: 0 })
      b.box(0.5, 0.05, 0.4, -0.08, 0.425, 0.04, C.bone, { r: 0.006, ry: 0.12, m: 'matte' })
      b.box(0.44, 0.045, 0.34, -0.06, 0.475, 0.04, C.rust, { r: 0.006, ry: -0.08, m: 'matte' })
      legs(b, 0.76, 0.72, 0.38, -0.02, p.c, 0.026)
    },
  },
]

const BOOKS = [C.bone, C.ink, C.flax, C.rust, C.chalk, C.forest, C.stone, C.soot, C.linen, C.oxblood, C.ochre, C.slate]

const storage: ItemDef[] = [
  {
    id: 'bookshelf', name: 'Bookshelf', cat: 'storage', kind: 'floor', size: [2, 1], height: 3.8,
    variants: [v('Oak', C.oak, C.oak, C.black), v('Chalk', C.chalk, C.chalk, C.chalk), v('Walnut', C.walnut, C.walnut, C.black), v('Black', C.black, C.black, C.brass)],
    tops: [{ x: 0, z: -0.05, w: 2, d: 0.5, y: 3.8 }],
    build: (b, p) => {
      for (const s of [-1, 1]) for (const z of [-0.44, 0.34]) b.box(0.045, 3.78, 0.045, s * 0.945, 0, z, p.c, { r: 0 })
      const levels = [0.28, 1.14, 2.0, 2.86, 3.755]
      for (const y of levels) {
        b.box(1.87, 0.045, 0.8, 0, y, -0.05, p.a, { r: 0.008 })
        for (const z of [-0.44, 0.34]) b.box(1.87, 0.025, 0.025, 0, y - 0.025, z, p.c, { r: 0 })
      }
      let k = 3
      const row = (level: number, x0: number, x1: number) => {
        const y = levels[level] + 0.045
        for (let x = x0; ; ) {
          k = (k * 7 + 5) % 53
          const w = 0.055 + (k % 4) * 0.02
          const h = 0.46 + (k % 5) * 0.045
          if (x + w > x1) break
          b.box(w, h, 0.42 + (k % 3) * 0.04, x + w / 2, y, -0.12, BOOKS[k % BOOKS.length], { r: 0, m: 'matte' })
          x += w + 0.006
        }
      }
      const flat = (level: number, x: number, colors: string[]) =>
        colors.forEach((c, i) => b.box(0.5 - i * 0.05, 0.065, 0.4, x, levels[level] + 0.045 + i * 0.068, -0.08, c, { r: 0, ry: i % 2 ? 0.06 : -0.03, m: 'matte' }))
      row(0, -0.88, 0.1)
      b.box(0.52, 0.4, 0.54, 0.52, levels[0] + 0.045, -0.06, C.flax, { r: 0.01, m: 'cloth' })
      flat(1, -0.52, [C.forest, C.bone, C.rust])
      row(1, 0.12, 0.88)
      row(2, -0.88, -0.02)
      b.pot([[0.09, 0], [0.11, 0.015], [0.18, 0.15], [0.14, 0.29], [0.06, 0.37], [0.065, 0.46]], 0.5, levels[2] + 0.045, -0.06, C.clay, { m: 'clay' })
      b.lathe([[0, 0], [0.12, 0], [0.27, 0.13], [0.26, 0.14], [0, 0.05]], -0.48, levels[3] + 0.045, -0.06, C.soot, { crease: 0.9, m: 'glaze' })
      row(3, 0.05, 0.72)
    },
  },
  {
    id: 'sideboard', name: 'Sideboard', cat: 'storage', kind: 'floor', size: [3, 1], height: 1.15,
    variants: [v('Oak', C.oak, C.oak, C.black), v('Chalk', C.chalk, C.chalk, C.black), v('Walnut', C.walnut, C.walnut, C.black), v('Forest', C.forest, C.forest, C.brass)],
    tops: [{ x: 0, z: 0, w: 3, d: 1, y: 1.15 }],
    build: (b, p) => {
      b.box(2.94, 0.78, 0.86, 0, 0.37, -0.05, p.a, { r: 0.012 })
      reveal(b, 2.84, 0.68, 0, 0.42, 0.372)
      // Tambour front: a run of narrow upright slats.
      const n = 44
      for (let i = 0; i < n; i++) b.box(0.05, 0.67, 0.035, -1.42 + (2.84 * (i + 0.5)) / n, 0.425, 0.395, p.b, { r: 0 })
      for (const s of [-1, 1]) {
        for (const z of [-0.38, 0.28]) b.box(0.035, 0.37, 0.035, s * 1.2, 0, z, p.c, { r: 0 })
        b.box(0.035, 0.035, 0.66, s * 1.2, 0, -0.05, p.c, { r: 0 })
      }
    },
  },
  {
    id: 'dresser', name: 'Dresser', cat: 'storage', kind: 'floor', size: [2, 1], height: 1.85,
    variants: [v('Walnut', C.walnut, C.walnut, C.brass), v('Oak', C.oak, C.oak, C.black), v('Lichen', C.lichen, C.lichen, C.brass), v('Ink', C.ink, C.ink, C.brass)],
    tops: [{ x: 0, z: 0, w: 2, d: 1, y: 1.85 }],
    build: (b, p) => {
      b.box(1.92, 1.57, 0.86, 0, 0.28, -0.05, p.a, { r: 0.012 })
      reveal(b, 1.86, 1.49, 0, 0.32, 0.372)
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        b.box(0.915, 0.485, 0.035, s * 0.4675, 0.322 + i * 0.498, 0.39, p.b, { r: 0.006 })
        b.box(0.3, 0.02, 0.035, s * 0.4675, 0.74 + i * 0.498, 0.415, p.c, { r: 0 })
      }
      legs(b, 1.6, 0.6, 0.28, -0.05, p.c, 0.03)
    },
  },
  {
    id: 'wardrobe', name: 'Wardrobe', cat: 'storage', kind: 'floor', size: [2, 1], height: 4,
    variants: [v('Chalk', C.chalk, C.chalk, C.brass), v('Oak', C.oak, C.oak, C.black), v('Lichen', C.lichen, C.lichen, C.brass), v('Smoked oak', C.smoked, C.smoked, C.brass)],
    build: (b, p) => {
      b.box(1.8, 0.12, 0.74, 0, 0, -0.06, C.soot, { r: 0, m: 'matte' })
      b.box(1.94, 3.9, 0.86, 0, 0.1, -0.05, p.a, { r: 0.012 })
      reveal(b, 1.9, 3.82, 0, 0.14, 0.372)
      for (const s of [-1, 1]) {
        b.box(0.935, 3.8, 0.035, s * 0.4775, 0.15, 0.39, p.b, { r: 0.006 })
        b.box(0.028, 1.5, 0.045, s * 0.07, 1.25, 0.42, p.c, { r: 0 })
      }
    },
  },
]

/** Height of the light string along its length: two shallow swags. */
const swag = (x: number) => 0.32 - (1 - Math.pow((Math.abs(x) - 0.98) / 0.98, 2)) * 0.34

function bulbs(n: number) {
  const count = 12
  return Array.from({ length: count }, (_, i) => {
    const x = -1.78 + (3.56 * i) / (count - 1)
    return { x, y: swag(x) - 0.13, seq: i / (count - 1), glow: ['#FFD3A0', '#FFB66E', '#FFE6C8'][n] }
  })
}

/** Straight drum shade with a bright underside. */
const drum = (b: Builder, r: number, h: number, y: number, color: string) => {
  b.lathe([[r, 0], [r * 0.86, h], [0, h]], 0, y, 0, color, { seg: 40, ...SHADE })
  b.lathe([[0, 0.02], [r * 0.95, 0.015], [r, 0]], 0, y, 0, color, { seg: 40, ...INSIDE })
}

const lights: ItemDef[] = [
  {
    id: 'floorlamp', name: 'Floor lamp', cat: 'lights', kind: 'floor', size: [1, 1], height: 3.4, glow: 'lamp',
    variants: [v('Linen and black', C.bone, C.bone, C.black), v('Linen and brass', C.chalk, C.chalk, C.brass), v('Olive', C.olive, C.olive, C.black), v('Clay', C.clay, C.clay, C.brass)],
    emitters: [lamp([0, 3.05, 0], 15, 8, 1.8)],
    build: (b, p) => {
      b.cyl(0.28, 0.29, 0.035, 0, 0, 0, p.c, { r: 0.008 })
      b.cyl(0.018, 0.018, 2.85, 0, 0.03, 0, p.c)
      drum(b, 0.42, 0.56, 2.8, p.a)
    },
  },
  {
    id: 'lantern', name: 'Paper lantern', cat: 'lights', kind: 'floor', size: [1, 1], height: 1.9, glow: 'lamp',
    variants: [v('White paper', '#F1ECE1', C.bone, C.black), v('Natural', '#E3D3B8', C.flax, C.black), v('White and oak', '#F1ECE1', C.bone, C.oak)],
    emitters: [lamp([0, 1.05, 0], 10, 6, 1.6)],
    build: (b, p) => {
      b.use('paper')
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        b.bar([Math.sin(a) * 0.12, 0.3, Math.cos(a) * 0.12], [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], 0.013, p.c)
      }
      const prof: [number, number][] = []
      const rows = 26
      for (let i = 0; i <= rows; i++) {
        const t = i / rows
        const swell = 0.2 + 0.24 * Math.pow(Math.sin(Math.PI * (0.06 + t * 0.88)), 0.7)
        prof.push([swell - (i % 2 ? 0 : 0.012), t * 1.58])
      }
      b.lathe([[0, 0], ...prof, [0, 1.58]], 0, 0.27, 0, p.a, { seg: 28, crease: 0.3, glow: '#F2BC84', power: 0.7 })
    },
  },
  {
    id: 'tablelamp', name: 'Table lamp', cat: 'lights', kind: 'small', size: [0.5, 0.5], height: 1, glow: 'lamp',
    variants: [v('Olive glaze', C.bone, C.olive, C.brass), v('Terracotta', C.bone, C.rust, C.brass), v('Ink glaze', C.chalk, C.ink, C.brass), v('Travertine', C.chalk, TRAVERTINE, C.black)],
    emitters: [lamp([0, 0.76, 0], 8, 5.5, 1.3)],
    build: (b, p) => {
      b.use('glaze')
      b.pot([[0.1, 0], [0.125, 0.02], [0.17, 0.14], [0.155, 0.28], [0.08, 0.38], [0.036, 0.43], [0.036, 0.47]], 0, 0, 0, p.b)
      b.cyl(0.016, 0.016, 0.2, 0, 0.44, 0, p.c)
      drum(b, 0.29, 0.38, 0.58, p.a)
    },
  },
  {
    id: 'desklamp', name: 'Desk lamp', cat: 'lights', kind: 'small', size: [0.5, 0.5], height: 1.05, glow: 'lamp',
    variants: [v('Black', C.black, C.black, C.black), v('Brass', C.brass, C.brass, C.brass), v('Chalk', C.chalk, C.chalk, C.steel), v('Oxblood', C.oxblood, C.oxblood, C.black)],
    emitters: [{ at: [0, 0.74, 0.26], color: '#FFD6A8', power: 6, reach: 4.5, halo: 0.95 }],
    build: (b, p) => {
      b.cyl(0.15, 0.155, 0.03, 0, 0, -0.12, p.a, { r: 0.006 })
      b.bar([0, 0.02, -0.12], [0, 0.56, -0.26], 0.012, p.c)
      b.bar([0, 0.56, -0.26], [0, 0.95, 0.08], 0.012, p.c)
      b.ball(0.026, 0, 0.56, -0.26, p.c)
      b.lathe([[0.155, 0], [0.145, 0.1], [0.05, 0.19], [0.04, 0.23], [0, 0.23]], 0, 0.79, 0.14, p.a, { rx: -0.42, crease: 0.9 })
      b.lathe([[0, 0], [0.135, 0], [0.155, 0.01]], 0, 0.788, 0.14, C.chalk, { rx: -0.42, glow: '#FFE8C6', power: 1.4 })
    },
  },
  {
    id: 'mushroom', name: 'Dome lamp', cat: 'lights', kind: 'small', size: [0.5, 0.5], height: 0.72, glow: 'lamp',
    variants: [v('Opal and brass', '#EFE8DB', C.brass, C.brass), v('Amber glass', '#C98A4B', C.brass, C.brass), v('Opal and black', '#EFE8DB', C.black, C.black), v('Smoke glass', '#8C7E72', C.black, C.black)],
    emitters: [{ at: [0, 0.5, 0], color: AMBER, power: 6, reach: 4.5, halo: 1.05 }],
    build: (b, p) => {
      b.cyl(0.14, 0.15, 0.03, 0, 0, 0, p.b, { r: 0.006 })
      b.cyl(0.03, 0.03, 0.42, 0, 0.02, 0, p.b)
      b.lathe([[0, 0], [0.26, 0], [0.28, 0.02], [0.27, 0.1], [0.235, 0.17], [0.17, 0.235], [0.09, 0.27], [0, 0.28]], 0, 0.42, 0, p.a, { seg: 40, crease: 1.0, m: 'glass', glow: '#FFC48A', power: 0.95 })
    },
  },
  {
    id: 'stringlights', name: 'String lights', cat: 'lights', kind: 'wall', size: [4, 0.75], height: 0.75, depth: 0.2, hang: 4.625, glow: 'string',
    variants: [v('Warm white', '#E9DDC8', C.black, C.black), v('Amber', '#D8A867', C.black, C.black), v('Soft white', '#F0EBE0', C.chalk, C.chalk)],
    emitters: [{ at: [0, -0.35, 1.5], color: '#FFC58A', power: 7, reach: 7, halo: 0 }],
    sparks: (n) => bulbs(n).map(({ x, y, glow, seq }) => ({ at: [x, y, 0.1], color: glow, halo: 0.42, seq })),
    build: (b, p, n) => {
      const pts: [number, number, number][] = []
      for (let i = 0; i <= 24; i++) {
        const x = -1.94 + (3.88 * i) / 24
        pts.push([x, swag(x), 0.07])
      }
      b.rod(pts, 0.011, p.b, { seg: 48 })
      for (const x of [-1.94, 0, 1.94]) b.cyl(0.028, 0.028, 0.05, x, swag(x) - 0.025, 0.03, p.c, { rx: Math.PI / 2 })
      for (const { x, y, glow, seq } of bulbs(n)) {
        b.cyl(0.024, 0.024, 0.07, x, y + 0.045, 0.07, p.b)
        b.ball(0.056, x, y, 0.07, p.a, { m: 'glass', s: [1, 1.15, 1], seg: 2, glow, power: 1.7, seq })
      }
    },
  },
  {
    id: 'sconce', name: 'Wall light', cat: 'lights', kind: 'wall', size: [1, 1], height: 1, depth: 0.5, hang: 3.5, glow: 'lamp',
    variants: [v('Brass', '#EFE8DB', C.brass, C.brass), v('Black', '#EFE8DB', C.black, C.black), v('Steel', '#EFE8DB', C.steel, C.steel)],
    emitters: [lamp([0, 0.12, 0.42], 8, 5.5, 1.3)],
    build: (b, p) => {
      b.cyl(0.13, 0.13, 0.035, 0, -0.2175, 0.02, p.c, { rx: Math.PI / 2, r: 0.006 })
      b.rod([[0, -0.2, 0.03], [0, -0.2, 0.18], [0, -0.17, 0.26], [0, -0.08, 0.27]], 0.018, p.c, { seg: 16 })
      b.cyl(0.075, 0.06, 0.05, 0, -0.1, 0.27, p.c)
      b.ball(0.2, 0, 0.1, 0.27, p.a, { m: 'glass', glow: '#FFDDB2', power: 1.05 })
    },
  },
]

const plants: ItemDef[] = [
  {
    id: 'monstera', name: 'Rubber plant', cat: 'plants', kind: 'floor', size: [1, 1], height: 2.5,
    variants: [v('Terracotta', C.rust, C.leafDark, C.leaf), v('Chalk', C.chalk, C.leafDark, C.leaf), v('Black', C.black, C.leafDark, C.leaf)],
    build: (b, p) => {
      b.lathe([[0, 0], [0.29, 0], [0.34, 0.6], [0.315, 0.6], [0.31, 0.55], [0, 0.55]], 0, 0, 0, p.a, { seg: 36, m: 'clay' })
      b.cyl(0.3, 0.3, 0.03, 0, 0.53, 0, C.soil)
      const n = 15
      const stems: [number, number, number][] = [[0.1, 2.05, 0.06], [-0.13, 1.8, 0.1], [0.02, 1.6, -0.14]]
      for (const [x, y, z] of stems) b.rod([[x * 0.3, 0.54, z * 0.3], [x * 0.7, y * 0.62, z * 0.7], [x, y, z]], 0.02, C.walnut)
      for (let i = 0; i < n; i++) {
        const [sx, sy, sz] = stems[i % 3]
        const t = 0.46 + 0.54 * (Math.floor(i / 3) / (n / 3 - 1))
        const a = i * 2.4
        b.leaf(0.62 - t * 0.14, 0.3, sx * t, 0.54 + (sy - 0.54) * t, sz * t, a, 0.42 + t * 0.62, i % 3 ? p.b : p.c, 0.8)
      }
    },
  },
  {
    id: 'figtree', name: 'Olive tree', cat: 'plants', kind: 'floor', size: [1, 1], height: 3.5,
    variants: [v('Stone pot', C.linen, C.leafPale, C.stone), v('Terracotta pot', C.clay, C.leaf, C.walnut), v('Black pot', C.black, C.leafPale, C.stone)],
    build: (b, p) => {
      b.use('wood')
      b.pot([[0.25, 0], [0.28, 0.02], [0.375, 0.24], [0.38, 0.42], [0.335, 0.58]], 0, 0, 0, p.a, { seg: 40, m: 'clay' })
      b.cyl(0.305, 0.305, 0.03, 0, 0.555, 0, C.soil)
      b.rod([[0, 0.5, 0], [0.05, 0.95, 0.03], [-0.03, 1.4, 0.02], [0.02, 1.85, 0]], 0.036, p.c)
      let s = 11
      const rand = () => (s = (s * 16807) % 2147483647) / 2147483647
      const limbs = 9
      for (let i = 0; i < limbs; i++) {
        const a = i * 2.4 + 0.4
        const up = 0.5 + 1.0 * (i / limbs)
        const out = 0.62 - 0.36 * (i / limbs)
        const from = [0, 1.45 + 0.4 * (i / limbs), 0]
        const to = [Math.sin(a) * out, from[1] + up, Math.cos(a) * out]
        const at = (t: number) => from.map((f, k) => f + (to[k] - f) * t + (k === 1 ? 0.12 * Math.sin(Math.PI * t) : 0)) as [number, number, number]
        b.rod([at(0), at(0.5), at(1)], 0.012, p.c, { seg: 6 })
        for (let j = 0; j < 22; j++) {
          const [x, y, z] = at(0.22 + 0.8 * (j / 21))
          b.blade(0.2 + rand() * 0.1, 0.085, x, y, z, a + (rand() - 0.5) * 4.6, -0.35 + rand() * 1.4, rand() > 0.45 ? p.b : C.leaf)
        }
      }
    },
  },
  {
    id: 'succulent', name: 'Snake plant', cat: 'plants', kind: 'small', size: [0.5, 0.5], height: 0.85,
    variants: [v('Bone pot', C.bone, C.leafDark, C.leafPale), v('Terracotta pot', C.clay, C.leafDark, C.leaf), v('Black pot', C.black, C.leaf, C.leafPale)],
    build: (b, p) => {
      b.cyl(0.18, 0.15, 0.24, 0, 0, 0, p.a, { r: 0.01, m: 'glaze' })
      b.cyl(0.155, 0.155, 0.012, 0, 0.235, 0, C.soil)
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4
        const r = 0.02 + (i % 3) * 0.035
        b.leaf(0.36 + (i % 4) * 0.07, 0.095, Math.sin(a) * r, 0.23, Math.cos(a) * r, a, 1.5 - (i % 3) * 0.1, i % 2 ? p.b : p.c, 0.14)
      }
    },
  },
  {
    id: 'flowers', name: 'Vase with branches', cat: 'plants', kind: 'small', size: [0.5, 0.5], height: 1.25,
    variants: [v('Blossom', C.soot, '#E9DED0', C.walnut), v('Olive branch', C.bone, C.leafPale, C.walnut), v('Dried rust', C.clay, C.rust, C.smoked), v('Eucalyptus', C.stone, '#93A39A', C.stone)],
    build: (b, p) => {
      b.use('wood')
      b.pot([[0.08, 0], [0.1, 0.015], [0.15, 0.13], [0.125, 0.25], [0.06, 0.34], [0.043, 0.4], [0.06, 0.46]], 0, 0, 0, p.a, { m: 'glaze' })
      const tips: [number, number, number][] = [[0.26, 1.12, 0.06], [-0.2, 1.22, 0.1], [0.04, 1.02, -0.22], [-0.08, 0.92, 0.2]]
      tips.forEach(([x, y, z], i) => {
        const at = (t: number): [number, number, number] => [x * t * t, 0.4 + (y - 0.4) * t, z * t * t]
        b.rod([at(0), at(0.5), at(1)], 0.009, p.c, { seg: 8 })
        for (let j = 0; j < 9; j++) {
          const q = at(0.3 + 0.7 * (j / 8))
          b.blade(0.1 + (j % 3) * 0.015, 0.062, ...q, i + j * 2.4, 0.2 + (j % 4) * 0.22, p.b)
        }
      })
    },
  },
  {
    id: 'hangingplant', name: 'Trailing plant', cat: 'plants', kind: 'wall', size: [1, 2], height: 2, depth: 0.9, hang: 3.8,
    variants: [v('Chalk pot', C.chalk, C.leaf, C.black), v('Terracotta pot', C.clay, C.leafDark, C.black), v('Black pot', C.black, C.leafPale, C.brass)],
    build: (b, p) => {
      b.use('cloth')
      b.box(0.06, 0.3, 0.025, 0, 0.62, 0.015, p.c, { r: 0 })
      b.bar([0, 0.88, 0.02], [0, 0.88, 0.46], 0.014, p.c)
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        b.bar([0, 0.88, 0.45], [Math.sin(a) * 0.23, 0.26, 0.45 + Math.cos(a) * 0.23], 0.006, C.flax, { seg: 4 })
      }
      b.lathe([[0, 0], [0.12, 0], [0.22, 0.12], [0.245, 0.29], [0.225, 0.29], [0, 0.25]], 0, -0.02, 0.45, p.a, { crease: 0.9, m: 'clay' })
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4
        b.blade(0.2, 0.13, Math.sin(a) * 0.08, 0.25 + (i % 3) * 0.02, 0.45 + Math.cos(a) * 0.08, a, 0.2 + (i % 4) * 0.28, i % 3 ? p.b : C.leafPale)
      }
      const vines = [[0.6, 0.86], [1.7, 0.52], [-0.5, 1.02], [-1.6, 0.7], [0.1, 0.62], [2.4, 0.4]]
      vines.forEach(([a, len]) => {
        const at = (t: number): [number, number, number] => {
          const out = 0.2 + 0.11 * Math.min(1, t * 3)
          return [Math.sin(a) * out, 0.28 - 0.05 * t - len * t * t * 0.4 - len * t * 0.6, 0.45 + Math.cos(a) * out]
        }
        b.rod([at(0), at(0.3), at(0.65), at(1)], 0.007, C.leafDark, { seg: 10 })
        const m = Math.round(len / 0.085)
        for (let i = 0; i < m; i++) b.blade(0.13, 0.1, ...at(0.12 + (0.88 * i) / m), a + (i % 2 ? 1.1 : -1.1), -0.55, i % 3 ? p.b : C.leafPale)
      })
    },
  },
]

/** Thin frame with a mat board. The picture surface sits at PRINT. */
const PRINT = 0.062
const frame = (b: Builder, w: number, h: number, x: number, y: number, edge: string, mat: string) => {
  b.box(w, h, 0.055, x, y - h / 2, 0.0275, edge, { r: 0 })
  b.box(w - 0.06, h - 0.06, 0.01, x, y - h / 2 + 0.03, 0.053, mat, { r: 0 })
}
const patch = (b: Builder, w: number, h: number, x: number, y: number, color: string, layer = 0) =>
  b.box(w, h, 0.008, x, y - h / 2, PRINT + layer * 0.006, color, { r: 0 })
const disc = (b: Builder, r: number, x: number, y: number, color: string, layer = 0) =>
  b.cyl(r, r, 0.008, x, y - 0.004, PRINT + layer * 0.006, color, { rx: Math.PI / 2, r: 0.001, seg: 40 })

const pane = (b: Builder, w: number, h: number, x = 0) => {
  b.box(w, h, 0.03, x, -h / 2, 0.02, C.mist, { r: 0, sky: true })
}

const wall: ItemDef[] = [
  {
    id: 'window', name: 'Window', cat: 'wall', kind: 'wall', size: [2, 2], height: 2, depth: 0.3, hang: 3.25,
    variants: [v('Chalk', C.chalk, C.chalk, C.chalk), v('Oak', C.oak, C.oak, C.oak), v('Black steel', C.black, C.black, C.black), v('Slate', C.slate, C.slate, C.slate)],
    build: (b, p) => {
      pane(b, 1.86, 1.86)
      for (const s of [-1, 1]) {
        b.box(0.07, 1.94, 0.12, s * 0.935, -0.97, 0.06, p.a, { r: 0.008 })
        b.box(1.94, 0.07, 0.12, 0, s * 0.935 - 0.035, 0.06, p.a, { r: 0.008 })
        b.box(1.86, 0.035, 0.06, 0, s * 0.31 - 0.0175, 0.05, p.a, { r: 0 })
      }
      b.box(0.045, 1.86, 0.07, 0, -0.93, 0.05, p.a, { r: 0 })
      b.box(2, 0.045, 0.24, 0, -1.01, 0.12, p.b, { r: 0.008 })
    },
  },
  {
    id: 'widewindow', name: 'Curtained window', cat: 'wall', kind: 'wall', size: [4, 2.5], height: 2.5, depth: 0.35, hang: 3.25,
    variants: [v('Linen', C.chalk, C.linen, C.black), v('Rust', C.chalk, C.clay, C.brass), v('Olive', C.black, C.olive, C.black), v('Ink', C.chalk, C.ink, C.brass)],
    build: (b, p) => {
      pane(b, 2.6, 2.0)
      for (const s of [-1, 1]) {
        b.box(0.07, 2.08, 0.12, s * 1.3, -1.04, 0.06, p.a, { r: 0.008 })
        b.box(2.67, 0.07, 0.12, 0, s * 1.005 - 0.035, 0.06, p.a, { r: 0.008 })
        b.box(0.04, 2.0, 0.06, s * 0.43, -1.0, 0.05, p.a, { r: 0 })
        const folds = 9
        for (let i = 0; i < folds; i++) b.cyl(0.052, 0.056, 2.36, s * (1.14 + i * 0.086), -1.24, 0.2 + (i % 2) * 0.045, p.b, { seg: 12, r: 0.004, m: 'linen' })
      }
      b.bar([-1.96, 1.15, 0.22], [1.96, 1.15, 0.22], 0.018, p.c)
    },
  },
  {
    id: 'poster', name: 'Art print', cat: 'wall', kind: 'wall', size: [1, 1.5], height: 1.5, depth: 0.12, hang: 3.25,
    variants: [v('Arch', C.chalk, C.rust, C.oak), v('Field', C.chalk, C.olive, C.black), v('Line', C.chalk, C.soot, C.black), v('Blocks', C.bone, C.ochre, C.walnut)],
    build: (b, p, n) => {
      b.use('matte')
      frame(b, 0.96, 1.42, 0, 0, p.c, p.a)
      if (n === 0) {
        patch(b, 0.7, 1.12, 0, 0, C.linen)
        disc(b, 0.23, 0, 0.12, C.rust, 1)
        patch(b, 0.46, 0.68, 0, -0.22, C.rust, 1)
        disc(b, 0.115, 0, -0.06, C.oxblood, 2)
        patch(b, 0.23, 0.5, 0, -0.31, C.oxblood, 2)
      } else if (n === 1) {
        patch(b, 0.7, 1.12, 0, 0, C.lichen)
        patch(b, 0.6, 0.44, 0, 0.27, C.forest, 1)
        patch(b, 0.6, 0.12, 0, -0.06, C.ochre, 1)
        patch(b, 0.6, 0.34, 0, -0.34, C.olive, 1)
      } else if (n === 2) {
        b.rod([[-0.2, -0.46, PRINT], [-0.25, -0.1, PRINT], [-0.05, 0.12, PRINT], [-0.2, 0.36, PRINT], [0.05, 0.46, PRINT], [0.2, 0.26, PRINT], [0.08, 0.06, PRINT], [0.26, -0.16, PRINT], [0.1, -0.46, PRINT]], 0.009, C.soot, { seg: 60 })
        disc(b, 0.09, 0.12, -0.2, C.clay)
      } else {
        patch(b, 0.42, 0.52, -0.14, 0.26, C.ochre)
        patch(b, 0.24, 0.7, 0.2, 0.0, C.ink, 1)
        patch(b, 0.5, 0.26, -0.08, -0.32, C.clay)
        patch(b, 0.2, 0.2, -0.14, -0.08, C.soot, 2)
      }
    },
  },
  {
    id: 'frames', name: 'Framed set', cat: 'wall', kind: 'wall', size: [2, 1.5], height: 1.5, depth: 0.12, hang: 3.25,
    variants: [v('Oak', C.oak, C.rust, C.ink), v('Black', C.black, C.olive, C.clay), v('Walnut', C.walnut, C.ochre, C.forest)],
    build: (b, p) => {
      b.use('matte')
      frame(b, 0.9, 1.26, -0.5, 0, p.a, C.chalk)
      frame(b, 0.8, 0.58, 0.44, 0.34, p.a, C.chalk)
      frame(b, 0.8, 0.58, 0.44, -0.34, p.a, C.chalk)
      patch(b, 0.54, 0.78, -0.5, 0.05, C.linen)
      patch(b, 0.54, 0.34, -0.5, -0.17, p.b, 1)
      disc(b, 0.13, -0.42, 0.17, p.c, 1)
      patch(b, 0.52, 0.32, 0.44, 0.34, C.mist)
      patch(b, 0.52, 0.12, 0.44, 0.24, p.c, 1)
      patch(b, 0.24, 0.34, 0.32, -0.34, p.b)
      patch(b, 0.24, 0.34, 0.57, -0.34, C.flax)
    },
  },
  {
    id: 'mirror', name: 'Round mirror', cat: 'wall', kind: 'wall', size: [1.5, 1.5], height: 1.5, depth: 0.12, hang: 3.25,
    variants: [v('Black', C.black, C.black, C.black), v('Brass', C.brass, C.brass, C.brass), v('Oak', C.oak, C.oak, C.oak)],
    build: (b, p) => {
      b.cyl(0.7, 0.7, 0.03, 0, -0.015, 0.03, C.mist, { rx: Math.PI / 2, r: 0.002, seg: 56, sky: true })
      b.ring(0.705, 0.024, 0, 0, 0.04, p.a, { seg: 56 })
    },
  },
  {
    id: 'wallshelf', name: 'Wall shelf', cat: 'wall', kind: 'wall', size: [2, 0.5], height: 0.5, depth: 0.8, hang: 3,
    variants: [v('Oak', C.oak, C.oak, C.black), v('Chalk', C.chalk, C.chalk, C.brass), v('Walnut', C.walnut, C.walnut, C.black), v('Black', C.black, C.black, C.brass)],
    tops: [{ x: 0, z: 0.4, w: 2, d: 0.5, y: 0.06 }],
    build: (b, p) => {
      b.box(1.96, 0.06, 0.7, 0, 0, 0.35, p.a, { r: 0.008 })
      for (const s of [-1, 1]) {
        b.box(0.03, 0.24, 0.02, s * 0.72, -0.22, 0.01, p.c, { r: 0 })
        b.box(0.03, 0.02, 0.62, s * 0.72, -0.02, 0.31, p.c, { r: 0 })
      }
    },
  },
]

/** Shared kitchen carcass: recessed plinth, dark reveal and a thin worktop. */
const unit = (b: Builder, w: number, p: Variant) => {
  b.box(w - 0.04, 0.17, 0.74, 0, 0, -0.08, C.soot, { r: 0, m: 'matte' })
  b.box(w - 0.02, 1.58, 0.86, 0, 0.16, -0.05, p.a, { r: 0.006 })
  reveal(b, w - 0.06, 1.5, 0, 0.18, 0.372)
  b.box(w, 0.055, 0.98, 0, 1.745, 0, p.b, { r: 0.008, m: p.b !== C.black ? undefined : w > 1 ? 'stone' : 'glass' })
}
const front = (b: Builder, w: number, h: number, x: number, y: number, p: Variant, pull = 0.3) => {
  b.box(w, h, 0.035, x, y, 0.39, p.a, { r: 0.005 })
  if (pull) b.box(pull, 0.018, 0.04, x, y + h - 0.03, 0.415, p.c, { r: 0 })
}

const KITCHEN = [v('Olive', C.olive, MARBLE, C.brass), v('Chalk', C.chalk, C.oak, C.black), v('Oak', C.oak, C.black, C.black), v('Ink', C.ink, MARBLE, C.brass)]

const kitchen: ItemDef[] = [
  {
    id: 'counter', name: 'Counter', cat: 'kitchen', kind: 'floor', size: [2, 1], height: 1.8,
    variants: KITCHEN,
    tops: [{ x: 0, z: 0, w: 2, d: 1, y: 1.8 }],
    build: (b, p) => {
      unit(b, 2, p)
      for (const [y, h] of [[0.18, 0.62], [0.812, 0.45], [1.274, 0.39]]) front(b, 0.968, h, -0.491, y, p)
      front(b, 0.968, 1.484, 0.491, 0.18, p)
    },
  },
  {
    id: 'sinkunit', name: 'Sink', cat: 'kitchen', kind: 'floor', size: [2, 1], height: 1.8,
    variants: KITCHEN,
    tops: [{ x: 0.75, z: 0, w: 0.5, d: 1, y: 1.8 }],
    build: (b, p) => {
      unit(b, 2, p)
      for (const s of [-1, 1]) front(b, 0.968, 1.484, s * 0.491, 0.18, p)
      b.box(1.1, 0.006, 0.6, -0.3, 1.8, 0.05, '#A7A8A5', { r: 0, m: 'metal' })
      b.box(1.04, 0.006, 0.54, -0.3, 1.804, 0.05, '#6E7170', { r: 0, m: 'metal' })
      b.rod([[-0.3, 1.8, -0.34], [-0.3, 2.3, -0.34], [-0.3, 2.46, -0.25], [-0.3, 2.46, -0.1], [-0.3, 2.34, -0.02]], 0.022, p.c, { seg: 24 })
      b.bar([-0.3, 1.87, -0.34], [-0.14, 1.9, -0.34], 0.012, p.c)
    },
  },
  {
    id: 'stove', name: 'Oven', cat: 'kitchen', kind: 'floor', size: [1, 1], height: 1.8, glow: 'lamp',
    variants: [v('Olive', C.olive, C.black, C.brass), v('Chalk', C.chalk, C.black, C.black), v('Steel', C.steel, C.black, C.steel), v('Ink', C.ink, C.black, C.brass)],
    tops: [{ x: 0, z: 0, w: 1, d: 1, y: 1.8 }],
    emitters: [{ at: [0, 0.8, 0.8], color: AMBER, power: 3, reach: 3, halo: 0.7 }],
    build: (b, p) => {
      unit(b, 1, p)
      for (const [x, z, r] of [[-0.23, -0.2, 0.13], [0.23, -0.2, 0.1], [-0.23, 0.22, 0.1], [0.23, 0.22, 0.13]]) b.ring(r, 0.006, x, 1.802, z, '#8B8780', { m: 'matte', rx: Math.PI / 2, seg: 28 })
      b.box(0.94, 0.24, 0.035, 0, 1.424, 0.39, p.a, { r: 0.005 })
      for (const x of [-0.32, -0.11, 0.11, 0.32]) b.cyl(0.042, 0.042, 0.05, x, 1.52, 0.425, p.c, { rx: Math.PI / 2 })
      b.box(0.94, 0.86, 0.035, 0, 0.55, 0.39, C.soot, { r: 0.005, m: 'glass' })
      b.box(0.72, 0.5, 0.012, 0, 0.66, 0.408, '#24211F', { r: 0, m: 'glass', glow: '#E8924A', power: 0.8 })
      b.box(0.78, 0.028, 0.03, 0, 1.3, 0.45, p.c, { r: 0 })
      for (const s of [-1, 1]) b.box(0.025, 0.028, 0.05, s * 0.36, 1.3, 0.42, p.c, { r: 0 })
      b.box(0.94, 0.35, 0.035, 0, 0.18, 0.39, p.a, { r: 0.005 })
    },
  },
  {
    id: 'fridge', name: 'Fridge', cat: 'kitchen', kind: 'floor', size: [1, 1], height: 3.6,
    variants: [v('Steel', C.steel, C.steel, C.graphite), v('Olive', C.olive, C.olive, C.brass), v('Chalk', C.chalk, C.chalk, C.black), v('Black', C.black, C.black, C.steel)],
    tops: [{ x: 0, z: 0, w: 1, d: 1, y: 3.6 }],
    build: (b, p) => {
      b.box(0.92, 0.12, 0.72, 0, 0, -0.08, C.soot, { r: 0, m: 'matte' })
      b.box(0.98, 3.5, 0.86, 0, 0.1, -0.05, p.a, { r: 0.008 })
      reveal(b, 0.94, 3.42, 0, 0.13, 0.372)
      b.box(0.95, 1.14, 0.045, 0, 0.13, 0.395, p.a, { r: 0.008 })
      b.box(0.95, 2.26, 0.045, 0, 1.29, 0.395, p.a, { r: 0.008 })
      b.box(0.03, 1.3, 0.05, -0.38, 1.6, 0.435, p.c, { r: 0 })
      b.box(0.03, 0.6, 0.05, -0.38, 0.55, 0.435, p.c, { r: 0 })
    },
  },
  {
    id: 'wallcabinet', name: 'Wall cabinet', cat: 'kitchen', kind: 'wall', size: [2, 1.5], height: 1.5, depth: 0.72, hang: 3.75, glow: 'lamp',
    variants: KITCHEN,
    emitters: [{ at: [0, -0.98, 0.42], color: '#FFD6A8', power: 5, reach: 4, halo: 0 }],
    build: (b, p) => {
      b.box(1.98, 1.46, 0.6, 0, -0.73, 0.3, p.a, { r: 0.006 })
      reveal(b, 1.94, 1.42, 0, -0.71, 0.6)
      for (const s of [-1, 1]) b.box(0.968, 1.41, 0.035, s * 0.491, -0.705, 0.62, p.a, { r: 0.005 })
      b.box(1.7, 0.02, 0.05, 0, -0.745, 0.46, C.chalk, { r: 0, glow: '#FFE3BC', power: 1.4 })
    },
  },
]

const OFF = SCREEN

const small: ItemDef[] = [
  {
    id: 'tv', name: 'TV', cat: 'small', kind: 'small', size: [2, 0.5], height: 1.25, glow: 'screen',
    variants: [v('Black', C.soot, C.soot, C.soot), v('Oak frame', C.oak, C.oak, C.black), v('Chalk frame', C.chalk, C.chalk, C.chalk)],
    emitters: [{ at: [0, 0.72, 0.85], color: '#C9CBD6', power: 6, reach: 5, halo: 1.2 }],
    build: (b, p) => {
      b.use('coat')
      for (const s of [-1, 1]) b.box(0.04, 0.09, 0.34, s * 0.6, 0, 0, p.c, { r: 0 })
      b.box(1.94, 1.13, 0.065, 0, 0.08, 0, p.a, { r: 0.008 })
      const z = 0.034
      // A quiet film still: hills under an evening sky.
      const bands = ['#465A70', '#5F6E7C', '#8A8580', '#B99A78']
      bands.forEach((c, i) => b.box(1.88, 0.17, 0.006, 0, 0.99 - i * 0.17, z, OFF, { r: 0, glow: c, power: 1 }))
      b.box(1.88, 0.24, 0.006, 0, 0.26, z, OFF, { r: 0, glow: '#6D5A4C', power: 0.9 })
      b.box(1.88, 0.155, 0.006, 0, 0.11, z, OFF, { r: 0, glow: '#332C2A', power: 1 })
      b.box(1.1, 0.1, 0.006, -0.39, 0.49, z + 0.003, OFF, { r: 0, glow: '#6D5A4C', power: 0.9 })
      b.box(0.5, 0.07, 0.006, -0.55, 0.58, z + 0.003, OFF, { r: 0, glow: '#6D5A4C', power: 0.9 })
      b.box(0.9, 0.07, 0.006, 0.49, 0.26, z + 0.003, OFF, { r: 0, glow: '#332C2A', power: 1 })
    },
  },
  {
    id: 'monitor', name: 'Monitor', cat: 'small', kind: 'small', size: [1, 0.5], height: 1.05, glow: 'screen',
    variants: [v('Black', C.soot, C.soot, C.steel), v('Steel', C.steel, C.steel, C.steel), v('Chalk', C.chalk, C.chalk, C.chalk)],
    emitters: [{ at: [0, 0.64, 0.6], color: '#C4CCDD', power: 4, reach: 4, halo: 0.9 }],
    build: (b, p) => {
      b.use('coat')
      b.box(0.42, 0.02, 0.28, 0, 0, -0.06, p.c, { r: 0 })
      b.box(0.07, 0.4, 0.025, 0, 0.01, -0.12, p.c, { r: 0 })
      b.box(1.16, 0.7, 0.045, 0, 0.32, -0.03, p.a, { r: 0.008 })
      b.box(1.12, 0.66, 0.006, 0, 0.34, -0.006, OFF, { r: 0, glow: '#23272F', power: 1 })
      b.box(0.24, 0.66, 0.006, -0.44, 0.34, -0.003, OFF, { r: 0, glow: '#2E343E', power: 1 })
      const lines: [number, number, string][] = [[0, 0.36, '#C7B79E'], [0.08, 0.48, '#8E9AA8'], [0.08, 0.3, '#8E9AA8'], [0.16, 0.4, '#B58B6A'], [0.08, 0.22, '#8E9AA8'], [0, 0.3, '#C7B79E']]
      lines.forEach(([x, w, c], i) => b.box(w, 0.022, 0.006, -0.24 + x + w / 2, 0.9 - i * 0.082, 0, OFF, { r: 0, glow: c, power: 1.1 }))
    },
  },
  {
    id: 'laptop', name: 'Laptop', cat: 'small', kind: 'small', size: [1, 0.5], height: 0.58, glow: 'screen',
    variants: [v('Silver', '#BDBEBB', '#8C8D8B', C.soot), v('Graphite', C.graphite, C.soot, C.soot), v('Sand', C.linen, C.flax, C.soot)],
    emitters: [{ at: [0, 0.4, 0.3], color: '#E6DED2', power: 3, reach: 3.5, halo: 0.7 }],
    build: (b, p) => {
      b.use('coat')
      b.box(0.82, 0.025, 0.54, 0, 0, 0.02, p.a, { r: 0 })
      b.box(0.7, 0.004, 0.24, 0, 0.025, -0.05, C.soot, { r: 0 })
      b.box(0.26, 0.004, 0.14, 0, 0.025, 0.18, p.b, { r: 0 })
      const t = -0.22
      const put = (w: number, h: number, x: number, y: number, dz: number, c: string, glow?: string) =>
        b.box(w, h, 0.012, x, 0.02 + (0.27 + y) * Math.cos(t) - h / 2, -0.25 + (0.27 + y) * Math.sin(t) + dz, c, { r: 0, rx: t, glow, power: 0.95 })
      put(0.82, 0.54, 0, 0, 0, p.a)
      put(0.78, 0.5, 0, 0, 0.004, OFF, '#E9E3D8')
      put(0.26, 0.34, -0.2, 0.02, 0.008, OFF, '#A9A196')
      put(0.3, 0.03, 0.16, 0.16, 0.008, OFF, '#4B4844')
      for (const [i, w] of [0.3, 0.28, 0.3, 0.18].entries()) put(w, 0.016, 0.01 + w / 2, 0.08 - i * 0.055, 0.008, OFF, '#8F887D')
    },
  },
  {
    id: 'mug', name: 'Cup', cat: 'small', kind: 'small', size: [0.5, 0.5], height: 0.22,
    variants: [v('Bone', C.bone, C.bone, '#3B2A20'), v('Ink', C.ink, C.ink, '#3B2A20'), v('Black', C.soot, C.soot, '#3B2A20'), v('Rust', C.rust, C.rust, '#3B2A20')],
    build: (b, p) => {
      b.use('glaze')
      b.lathe([[0, 0], [0.085, 0], [0.12, 0.04], [0.125, 0.21], [0.11, 0.21], [0.108, 0.17], [0, 0.17]], 0, 0, 0, p.a, { crease: 0.9 })
      b.cyl(0.109, 0.109, 0.01, 0, 0.165, 0, p.c, { m: 'glass' })
      b.ring(0.055, 0.012, 0.145, 0.115, 0, p.a, { seg: 18 })
    },
  },
  {
    id: 'books', name: 'Books', cat: 'small', kind: 'small', size: [0.5, 0.5], height: 0.24,
    variants: [v('Rust', C.bone, C.rust, C.ink), v('Forest', C.forest, C.chalk, C.ochre), v('Charcoal', C.soot, C.linen, C.oxblood)],
    build: (b, p) => {
      b.use('matte')
      const book = (w: number, h: number, d: number, y: number, ry: number, c: string) => {
        b.box(w, 0.01, d, 0, y, 0, c, { r: 0, ry })
        b.box(w, 0.01, d, 0, y + h - 0.01, 0, c, { r: 0, ry })
        b.box(w - 0.02, h - 0.02, d - 0.02, 0, y + 0.01, 0, C.chalk, { r: 0, ry })
        b.box(w, h, 0.012, Math.sin(ry) * (d / 2 - 0.006), y, Math.cos(ry) * (d / 2 - 0.006), c, { r: 0, ry })
      }
      book(0.5, 0.085, 0.4, 0, 0.06, p.a)
      book(0.46, 0.07, 0.36, 0.085, -0.05, p.b)
      book(0.38, 0.06, 0.3, 0.155, 0.16, p.c)
    },
  },
  {
    id: 'kettle', name: 'Kettle', cat: 'small', kind: 'small', size: [0.5, 0.5], height: 0.5,
    variants: [v('Black', C.soot, C.walnut, C.brass), v('Steel', C.steel, C.black, C.black), v('Chalk', C.chalk, C.oak, C.brass)],
    build: (b, p) => {
      b.use('coat')
      b.lathe([[0, 0], [0.18, 0], [0.19, 0.02], [0.145, 0.26], [0.13, 0.3], [0, 0.305]], 0, 0, 0, p.a)
      b.cyl(0.02, 0.02, 0.05, 0, 0.3, 0, p.b)
      b.rod([[0.15, 0.08, 0], [0.24, 0.1, 0], [0.25, 0.24, 0], [0.31, 0.33, 0], [0.35, 0.33, 0]], 0.013, p.a, { seg: 20 })
      b.rod([[-0.13, 0.27, 0], [-0.27, 0.27, 0], [-0.28, 0.12, 0]], 0.02, p.b, { seg: 14 })
    },
  },
  {
    id: 'cat', name: 'Cat', cat: 'small', kind: 'small', size: [1, 0.5], height: 0.38,
    variants: [v('Tabby', '#A08362', '#7E6447', '#D6C4AA'), v('Grey', '#85878A', '#6B6D71', '#B9BABB'), v('White', '#E6E0D6', '#CFC6B8', '#EFEAE2'), v('Black', '#35322F', '#282624', '#45413D')],
    build: (b, p) => {
      b.use('fur')
      b.ball(0.34, 0.05, 0.155, -0.03, p.a, { s: [1.14, 0.5, 0.74] })
      b.ball(0.2, 0.22, 0.17, -0.04, p.a, { s: [1.05, 0.88, 1.08] })
      b.ball(0.135, -0.3, 0.15, 0.1, p.a, { s: [1.08, 0.88, 0.95], seg: 3 })
      b.ball(0.06, -0.365, 0.115, 0.185, p.c, { s: [1.15, 0.75, 0.9], seg: 2 })
      for (const s of [-1, 1]) b.lathe([[0.045, 0], [0, 0.095]], -0.3 + s * 0.072, 0.232, 0.085, p.b, { seg: 4, rz: -s * 0.2, ry: 0.78 })
      b.rod([[0.38, 0.06, -0.06], [0.42, 0.05, 0.12], [0.22, 0.045, 0.25], [-0.08, 0.045, 0.27]], 0.038, p.b, { seg: 24 })
      b.ball(0.038, -0.08, 0.045, 0.27, p.b)
    },
  },
]

const rugs: ItemDef[] = [
  {
    id: 'rug', name: 'Flatweave rug', cat: 'rugs', kind: 'rug', size: [4, 3], height: 0.04,
    variants: [v('Rust', C.bone, C.rust, C.clay), v('Olive', C.bone, C.olive, C.lichen), v('Ink', C.linen, C.ink, C.slate), v('Charcoal', C.stone, C.soot, C.graphite)],
    build: (b, p) => {
      b.use('cloth')
      b.box(3.7, 0.035, 2.8, 0, 0, 0, p.a, { r: 0.006 })
      const line = (w: number, d: number, x: number, z: number, c: string) => b.box(w, 0.006, d, x, 0.033, z, c, { r: 0 })
      for (const s of [-1, 1]) {
        line(0.035, 2.5, s * 1.7, 0, p.b)
        line(3.435, 0.035, 0, s * 1.2325, p.b)
        line(0.16, 2.24, s * 1.5, 0, p.c)
        line(0.02, 2.24, s * 1.36, 0, p.b)
        for (let i = 0; i < 36; i++) b.box(0.11, 0.012, 0.018, s * 1.9, 0.004, -1.365 + i * 0.078, p.a, { r: 0 })
      }
    },
  },
  {
    id: 'roundrug', name: 'Round rug', cat: 'rugs', kind: 'rug', size: [3, 3], height: 0.04,
    variants: [v('Jute', C.flax, C.oak, C.oak), v('Bone', C.bone, C.rust, C.rust), v('Lichen', C.lichen, C.forest, C.forest), v('Charcoal', C.graphite, C.linen, C.linen)],
    build: (b, p) => {
      b.use('wool')
      const rings: [number, string][] = [[1.46, p.b], [1.42, p.a], [1.22, p.b], [1.19, p.a]]
      rings.forEach(([r, c], i) => b.cyl(r, r, 0.03, 0, i * 0.005, 0, c, { seg: 72, r: 0.004, m: 'wool' }))
    },
  },
]

export const CATALOG: ItemDef[] = [...seating, ...beds, ...tables, ...storage, ...lights, ...plants, ...wall, ...kitchen, ...small, ...rugs]
export const DEFS: Record<string, ItemDef> = Object.fromEntries(CATALOG.map((d) => [d.id, d]))

const cache = new Map<string, BufferGeometry>()

export function geometryFor(id: string, variant: number): BufferGeometry {
  const def = DEFS[id]
  const n = Math.min(variant, def.variants.length - 1)
  const key = `${id}:${n}`
  let g = cache.get(key)
  if (!g) {
    const b = new Builder()
    def.build(b, def.variants[n], n)
    g = b.build()
    cache.set(key, g)
  }
  return g
}
