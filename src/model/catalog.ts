import type { BufferGeometry } from 'three'
import { Builder } from './builder'
import { AMBER, C, WARM } from './palette'

export type Category =
  | 'seating' | 'beds' | 'tables' | 'storage' | 'lights' | 'plants' | 'wall' | 'kitchen' | 'small' | 'rugs'

export type Kind = 'floor' | 'rug' | 'small' | 'wall'
export type GlowKind = 'lamp' | 'string' | 'screen'

/** a: main colour, b: accent, c: wood or metal. */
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

const legs4 = (b: Builder, w: number, d: number, h: number, z: number, color: string, r = 0.06, top = r) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(top, r, h, (sx * w) / 2, 0, z + (sz * d) / 2, color, { seg: 8, r: 0.02 })
}

const lamp = (at: [number, number, number], power = 9, reach = 6, halo = 1.5): Emitter => ({ at, color: WARM, power, reach, halo })

const seating: ItemDef[] = [
  {
    id: 'sofa', name: 'Sofa', cat: 'seating', kind: 'floor', size: [4, 2], height: 1.7,
    variants: [v('Sage', C.sage, C.butter, C.oak), v('Blush', C.blush, C.milk, C.walnut), v('Sky', C.sky, C.peach, C.oak), v('Oat', C.oat, C.clay, C.walnut)],
    tops: [{ x: 0, z: 0.1, w: 3, d: 1, y: 0.94 }],
    build: (b, p) => {
      b.box(3.8, 0.42, 1.66, 0, 0.22, -0.1, p.a, { r: 0.12 })
      b.box(3.8, 1.3, 0.42, 0, 0.3, -0.74, p.a, { r: 0.18 })
      for (const s of [-1, 1]) {
        b.box(0.44, 0.92, 1.7, s * 1.7, 0.24, -0.08, p.a, { r: 0.18 })
        b.box(1.44, 0.34, 1.26, s * 0.735, 0.6, 0.08, p.a, { r: 0.14 })
        b.box(1.4, 0.66, 0.32, s * 0.73, 0.88, -0.48, p.a, { r: 0.15, rx: -0.14 })
        for (const z of [-0.75, 0.55]) b.cyl(0.07, 0.05, 0.24, s * 1.65, 0, z, p.c, { seg: 8, r: 0.02 })
      }
      b.box(0.56, 0.54, 0.2, -1.16, 0.93, -0.18, p.b, { r: 0.1, rx: -0.3, ry: 0.3 })
      b.box(0.5, 0.48, 0.2, 1.2, 0.93, -0.18, p.b, { r: 0.1, rx: -0.3, ry: -0.25 })
    },
  },
  {
    id: 'armchair', name: 'Armchair', cat: 'seating', kind: 'floor', size: [2, 2], height: 1.7,
    variants: [v('Peach', C.peach, C.milk, C.walnut), v('Mint', C.mint, C.butter, C.oak), v('Lilac', C.lilac, C.milk, C.oak), v('Cream', C.cream, C.sage, C.walnut)],
    tops: [{ x: 0, z: 0.1, w: 1, d: 1, y: 0.94 }],
    build: (b, p) => {
      b.box(1.7, 0.4, 1.5, 0, 0.26, -0.05, p.a, { r: 0.14 })
      b.box(1.66, 1.35, 0.4, 0, 0.36, -0.66, p.a, { r: 0.19, rx: -0.08 })
      for (const s of [-1, 1]) b.box(0.38, 0.78, 1.42, s * 0.72, 0.28, -0.04, p.a, { r: 0.17 })
      b.box(1.1, 0.32, 1.12, 0, 0.62, 0.08, p.a, { r: 0.14 })
      b.box(0.6, 0.5, 0.2, 0, 0.94, -0.32, p.b, { r: 0.1, rx: -0.25 })
      legs4(b, 1.3, 1.1, 0.28, -0.05, p.c, 0.05, 0.07)
    },
  },
  {
    id: 'chair', name: 'Chair', cat: 'seating', kind: 'floor', size: [1, 1], height: 1.85,
    variants: [v('Birch', C.birch, C.cream, C.birch), v('Sage', C.sage, C.cream, C.sage), v('Clay', C.clay, C.cream, C.clay), v('Milk', C.milk, C.sky, C.oak)],
    tops: [{ x: 0, z: 0.1, w: 0.5, d: 0.5, y: 0.98 }],
    build: (b, p) => {
      b.box(0.8, 0.12, 0.78, 0, 0.78, 0, p.a, { r: 0.05 })
      b.box(0.68, 0.1, 0.64, 0, 0.88, 0.02, p.b, { r: 0.05 })
      legs4(b, 0.62, 0.6, 0.8, 0, p.c, 0.045, 0.06)
      for (const s of [-1, 1]) b.bar([s * 0.32, 0.85, -0.33], [s * 0.34, 1.62, -0.42], 0.045, p.c)
      b.box(0.84, 0.42, 0.11, 0, 1.4, -0.41, p.a, { r: 0.05, rx: -0.1 })
    },
  },
  {
    id: 'deskchair', name: 'Desk chair', cat: 'seating', kind: 'floor', size: [1, 1], height: 1.95,
    variants: [v('Sky', C.sky, C.sky, C.slate), v('Peach', C.peach, C.peach, C.slate), v('Milk', C.milk, C.oat, C.oak), v('Plum', C.plum, C.lilac, C.ink)],
    tops: [{ x: 0, z: 0.05, w: 0.5, d: 0.5, y: 1.0 }],
    build: (b, p) => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3
        const [x, z] = [Math.sin(a) * 0.38, Math.cos(a) * 0.38]
        b.bar([0, 0.2, 0], [x, 0.13, z], 0.04, p.c)
        b.ball(0.07, x, 0.07, z, p.c)
      }
      b.cyl(0.055, 0.055, 0.6, 0, 0.18, 0, p.c, { seg: 8 })
      b.box(0.84, 0.22, 0.8, 0, 0.76, 0.02, p.a, { r: 0.1 })
      b.box(0.78, 0.8, 0.18, 0, 1.12, -0.38, p.b, { r: 0.09, rx: -0.12 })
      b.box(0.12, 0.5, 0.08, 0, 0.8, -0.46, p.c, { r: 0.03 })
    },
  },
  {
    id: 'stool', name: 'Stool', cat: 'seating', kind: 'floor', size: [1, 1], height: 1.2,
    variants: [v('Oak', C.oak, C.oak, C.oak), v('Butter', C.butter, C.butter, C.oak), v('Rose', C.rose, C.rose, C.walnut)],
    tops: [{ x: 0, z: 0, w: 0.5, d: 0.5, y: 1.2 }],
    build: (b, p) => {
      b.cyl(0.4, 0.38, 0.18, 0, 1.02, 0, p.a, { r: 0.07, seg: 16 })
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5
        b.bar([Math.sin(a) * 0.22, 1.04, Math.cos(a) * 0.22], [Math.sin(a) * 0.38, 0, Math.cos(a) * 0.38], 0.05, p.c)
      }
      b.ring(0.27, 0.025, 0, 0.42, 0, p.c, { rx: Math.PI / 2 })
    },
  },
  {
    id: 'pouf', name: 'Pouf', cat: 'seating', kind: 'floor', size: [1, 1], height: 0.7,
    variants: [v('Butter', C.butter, C.honey, C.oak), v('Blush', C.blush, C.rose, C.oak), v('Mint', C.mint, C.sage, C.oak), v('Clay', C.clay, C.peach, C.oak)],
    tops: [{ x: 0, z: 0, w: 0.5, d: 0.5, y: 0.66 }],
    build: (b, p) => {
      b.lathe([[0, 0], [0.34, 0.02], [0.46, 0.16], [0.49, 0.34], [0.44, 0.52], [0.3, 0.63], [0.08, 0.66], [0, 0.65]], 0, 0, 0, p.a, { seg: 12 })
      b.cyl(0.07, 0.09, 0.05, 0, 0.63, 0, p.b, { seg: 10, r: 0.02 })
      b.ring(0.47, 0.022, 0, 0.34, 0, p.b, { rx: Math.PI / 2, seg: 12 })
    },
  },
]

const beds: ItemDef[] = [
  {
    id: 'doublebed', name: 'Double bed', cat: 'beds', kind: 'floor', size: [3, 4], height: 2,
    variants: [v('Peach', C.peach, C.milk, C.oak), v('Sage', C.sage, C.milk, C.birch), v('Dusk', C.dusk, C.cream, C.walnut), v('Lilac', C.lilac, C.milk, C.milk)],
    tops: [{ x: 0, z: 0.5, w: 2, d: 2, y: 1.1 }],
    build: (b, p) => {
      b.box(2.86, 1.95, 0.24, 0, 0, -1.84, p.c, { r: 0.11 })
      b.box(2.8, 0.4, 3.7, 0, 0.2, 0.04, p.c, { r: 0.09 })
      for (const s of [-1, 1]) for (const z of [-1.5, 1.6]) b.cyl(0.09, 0.07, 0.22, s * 1.2, 0, z, p.c, { seg: 8 })
      b.box(2.64, 0.42, 3.56, 0, 0.52, 0.06, C.milk, { r: 0.16 })
      b.box(2.8, 0.42, 2.5, 0, 0.68, 0.64, p.a, { r: 0.17 })
      b.box(2.84, 0.3, 0.56, 0, 0.83, -0.52, p.b, { r: 0.13 })
      for (const s of [-1, 1]) {
        b.box(1.16, 0.34, 0.74, s * 0.64, 0.9, -1.24, p.b, { r: 0.15, rx: -0.22 })
      }
      b.box(0.86, 0.3, 0.5, 0, 1.02, -0.92, p.a, { r: 0.13, rx: -0.35 })
    },
  },
  {
    id: 'singlebed', name: 'Single bed', cat: 'beds', kind: 'floor', size: [2, 4], height: 1.8,
    variants: [v('Sky', C.sky, C.milk, C.birch), v('Butter', C.butter, C.milk, C.oak), v('Rose', C.rose, C.cream, C.milk), v('Moss', C.moss, C.cream, C.walnut)],
    tops: [{ x: 0, z: 0.5, w: 1.5, d: 2, y: 1.06 }],
    build: (b, p) => {
      b.box(1.86, 1.7, 0.2, 0, 0, -1.86, p.c, { r: 0.09 })
      b.box(1.86, 0.95, 0.18, 0, 0, 1.84, p.c, { r: 0.08 })
      b.box(1.78, 0.36, 3.6, 0, 0.24, 0, p.c, { r: 0.07 })
      b.box(1.66, 0.4, 3.46, 0, 0.5, 0, C.milk, { r: 0.15 })
      b.box(1.8, 0.4, 2.36, 0, 0.66, 0.54, p.a, { r: 0.16 })
      b.box(1.82, 0.28, 0.46, 0, 0.8, -0.54, p.b, { r: 0.12 })
      b.box(1.2, 0.34, 0.7, 0, 0.87, -1.24, p.b, { r: 0.15, rx: -0.2 })
    },
  },
]

const tables: ItemDef[] = [
  {
    id: 'desk', name: 'Desk', cat: 'tables', kind: 'floor', size: [3, 2], height: 1.56,
    variants: [v('Oak', C.oak, C.milk, C.oak), v('Milk', C.milk, C.peach, C.birch), v('Walnut', C.walnut, C.sage, C.walnut), v('Sky', C.birch, C.sky, C.birch)],
    tops: [{ x: 0, z: -0.2, w: 3, d: 1.5, y: 1.56 }],
    build: (b, p) => {
      b.box(2.92, 0.14, 1.5, 0, 1.42, -0.2, p.a, { r: 0.05 })
      b.box(0.82, 1.24, 1.24, 0.96, 0.2, -0.24, p.b, { r: 0.05 })
      for (let i = 0; i < 3; i++) {
        b.box(0.7, 0.33, 0.06, 0.96, 0.27 + i * 0.38, 0.4, p.b, { r: 0.025 })
        b.ball(0.045, 0.96, 0.44 + i * 0.38, 0.46, p.c)
      }
      for (const z of [-0.78, 0.38]) {
        b.cyl(0.07, 0.05, 1.42, -1.32, 0, z, p.c, { seg: 8, r: 0.02 })
        for (const s of [0.62, 1.3]) b.cyl(0.05, 0.04, 0.22, s, 0, z, p.c, { seg: 8, r: 0.02 })
      }
      b.box(1.8, 0.24, 0.07, -0.4, 1.16, -0.8, p.a, { r: 0.03 })
    },
  },
  {
    id: 'longtable', name: 'Long table', cat: 'tables', kind: 'floor', size: [4, 2], height: 1.5,
    variants: [v('Birch', C.birch, C.birch, C.birch), v('Milk', C.milk, C.milk, C.oak), v('Walnut', C.walnut, C.walnut, C.walnut), v('Sage', C.sage, C.sage, C.birch)],
    tops: [{ x: 0, z: 0, w: 4, d: 1.5, y: 1.5 }],
    build: (b, p) => {
      b.box(3.86, 0.15, 1.7, 0, 1.35, 0, p.a, { r: 0.06 })
      b.box(3.3, 0.18, 1.2, 0, 1.19, 0, p.c, { r: 0.05 })
      legs4(b, 3.3, 1.24, 1.36, 0, p.c, 0.07, 0.1)
    },
  },
  {
    id: 'roundtable', name: 'Round table', cat: 'tables', kind: 'floor', size: [2, 2], height: 1.5,
    variants: [v('Oak', C.oak, C.oak, C.oak), v('Milk', C.milk, C.milk, C.birch), v('Clay', C.clay, C.clay, C.cream), v('Mint', C.mint, C.mint, C.milk)],
    tops: [{ x: 0, z: 0, w: 1.5, d: 1.5, y: 1.5 }],
    build: (b, p) => {
      b.cyl(0.96, 0.94, 0.14, 0, 1.36, 0, p.a, { seg: 24, r: 0.06 })
      b.lathe([[0, 0], [0.56, 0], [0.56, 0.06], [0.3, 0.16], [0.14, 0.4], [0.11, 0.9], [0.2, 1.26], [0.34, 1.37], [0, 1.37]], 0, 0, 0, p.c, { seg: 14 })
    },
  },
  {
    id: 'coffeetable', name: 'Coffee table', cat: 'tables', kind: 'floor', size: [2, 1], height: 0.8,
    variants: [v('Oak', C.oak, C.oat, C.oak), v('Walnut', C.walnut, C.oak, C.walnut), v('Milk', C.milk, C.birch, C.birch)],
    tops: [{ x: 0, z: 0, w: 2, d: 1, y: 0.8 }],
    build: (b, p) => {
      b.box(1.9, 0.13, 0.94, 0, 0.67, 0, p.a, { r: 0.06 })
      b.box(1.56, 0.07, 0.68, 0, 0.28, 0, p.b, { r: 0.03 })
      legs4(b, 1.56, 0.66, 0.68, 0, p.c, 0.05, 0.07)
    },
  },
  {
    id: 'nightstand', name: 'Bedside table', cat: 'tables', kind: 'floor', size: [1, 1], height: 1.1,
    variants: [v('Birch', C.birch, C.milk, C.oak), v('Milk', C.milk, C.blush, C.birch), v('Walnut', C.walnut, C.oak, C.cocoa), v('Sage', C.sage, C.cream, C.oak)],
    tops: [{ x: 0, z: 0, w: 1, d: 1, y: 1.1 }],
    build: (b, p) => {
      b.box(0.92, 0.1, 0.9, 0, 1.0, -0.02, p.a, { r: 0.04 })
      b.box(0.84, 0.74, 0.8, 0, 0.27, -0.04, p.a, { r: 0.05 })
      b.box(0.7, 0.3, 0.06, 0, 0.64, 0.37, p.b, { r: 0.025 })
      b.box(0.7, 0.24, 0.06, 0, 0.35, 0.37, p.b, { r: 0.025 })
      b.ball(0.045, 0, 0.79, 0.43, p.c)
      b.ball(0.045, 0, 0.47, 0.43, p.c)
      legs4(b, 0.66, 0.62, 0.3, -0.04, p.c, 0.04, 0.05)
    },
  },
]

const BOOKS = [C.peach, C.sage, C.sky, C.butter, C.rose, C.lilac, C.cream, C.clay, C.mint, C.dusk]

const storage: ItemDef[] = [
  {
    id: 'bookshelf', name: 'Bookshelf', cat: 'storage', kind: 'floor', size: [2, 1], height: 3.8,
    variants: [v('Oak', C.oak, C.birch, C.oak), v('Milk', C.milk, C.oat, C.milk), v('Walnut', C.walnut, C.oak, C.walnut), v('Sage', C.sage, C.mint, C.sage)],
    tops: [{ x: 0, z: -0.05, w: 2, d: 0.5, y: 3.8 }],
    build: (b, p) => {
      b.box(1.84, 3.6, 0.07, 0, 0.1, -0.42, p.b, { r: 0 })
      for (const s of [-1, 1]) b.box(0.1, 3.77, 0.84, s * 0.91, 0, -0.04, p.a, { r: 0.035 })
      const levels = [0.12, 1.02, 1.92, 2.82, 3.7]
      for (const y of levels) b.box(1.86, 0.1, 0.82, 0, y, -0.04, p.a, { r: 0.03 })
      let k = 3
      const row = (y: number, x0: number, x1: number, skip = 0) => {
        let x = x0
        let i = 0
        while (x < x1) {
          k = (k * 7 + 5) % 53
          const w = 0.1 + (k % 4) * 0.025
          const h = 0.48 + (k % 5) * 0.045
          if (x + w > x1) break
          if (!(skip && i % skip === skip - 1)) b.box(w, h, 0.46 + (k % 3) * 0.04, x + w / 2, y, -0.12, BOOKS[k % BOOKS.length], { r: 0.015, seg: 1 })
          x += w + 0.012
          i++
        }
      }
      row(0.22, -0.82, 0.2)
      b.box(0.5, 0.42, 0.52, 0.52, 0.22, -0.06, C.oat, { r: 0.06 })
      row(1.12, -0.1, 0.84)
      b.cyl(0.16, 0.12, 0.24, -0.5, 1.12, -0.06, C.clay, { seg: 10 })
      b.ball(0.2, -0.5, 1.5, -0.06, C.leaf)
      row(2.02, -0.82, 0.4)
      b.lathe([[0, 0], [0.1, 0], [0.16, 0.14], [0.07, 0.32], [0.09, 0.4], [0, 0.4]], 0.62, 2.02, -0.04, C.peach, { seg: 10 })
      row(2.92, -0.3, 0.84)
      b.box(0.36, 0.09, 0.46, -0.58, 2.92, -0.08, C.dusk, { r: 0.02 })
      b.box(0.32, 0.08, 0.42, -0.57, 3.01, -0.08, C.butter, { r: 0.02 })
    },
  },
  {
    id: 'sideboard', name: 'Sideboard', cat: 'storage', kind: 'floor', size: [3, 1], height: 1.3,
    variants: [v('Oak', C.oak, C.birch, C.walnut), v('Milk', C.milk, C.oat, C.birch), v('Walnut', C.walnut, C.oak, C.cocoa), v('Moss', C.moss, C.sage, C.birch)],
    tops: [{ x: 0, z: 0, w: 3, d: 1, y: 1.3 }],
    build: (b, p) => {
      b.box(2.9, 0.96, 0.88, 0, 0.32, -0.03, p.a, { r: 0.06 })
      b.box(2.94, 0.08, 0.92, 0, 1.22, -0.03, p.a, { r: 0.035 })
      for (const x of [-0.95, 0, 0.95]) {
        b.box(0.86, 0.74, 0.06, x, 0.42, 0.42, p.b, { r: 0.028 })
        b.ball(0.05, x + 0.3, 0.8, 0.48, p.c)
      }
      legs4(b, 2.5, 0.62, 0.34, -0.03, p.c, 0.045, 0.06)
    },
  },
  {
    id: 'dresser', name: 'Dresser', cat: 'storage', kind: 'floor', size: [2, 1], height: 1.9,
    variants: [v('Blush', C.milk, C.blush, C.oak), v('Birch', C.birch, C.birch, C.walnut), v('Mint', C.milk, C.mint, C.birch), v('Dusk', C.dusk, C.sky, C.birch)],
    tops: [{ x: 0, z: 0, w: 2, d: 1, y: 1.9 }],
    build: (b, p) => {
      b.box(1.86, 1.56, 0.86, 0, 0.26, -0.04, p.a, { r: 0.06 })
      b.box(1.94, 0.1, 0.92, 0, 1.8, -0.03, p.a, { r: 0.04 })
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        b.box(0.82, 0.42, 0.06, s * 0.44, 0.34 + i * 0.48, 0.4, p.b, { r: 0.028 })
        b.ball(0.05, s * 0.44, 0.55 + i * 0.48, 0.46, p.c)
      }
      legs4(b, 1.56, 0.62, 0.28, -0.04, p.c, 0.05, 0.06)
    },
  },
  {
    id: 'wardrobe', name: 'Wardrobe', cat: 'storage', kind: 'floor', size: [2, 1], height: 4.1,
    variants: [v('Milk', C.milk, C.cream, C.oak), v('Birch', C.birch, C.birch, C.walnut), v('Sage', C.sage, C.sage, C.birch), v('Lilac', C.lilac, C.lilac, C.milk)],
    build: (b, p) => {
      b.box(1.9, 3.86, 0.88, 0, 0.2, -0.04, p.a, { r: 0.08 })
      for (const s of [-1, 1]) {
        b.box(0.88, 2.5, 0.07, s * 0.46, 1.38, 0.41, p.b, { r: 0.032 })
        b.box(0.88, 0.94, 0.07, s * 0.46, 0.34, 0.41, p.b, { r: 0.032 })
        b.box(0.05, 0.42, 0.07, s * 0.11, 2.3, 0.47, p.c, { r: 0.02 })
        b.box(0.36, 0.05, 0.06, s * 0.46, 0.8, 0.47, p.c, { r: 0.02 })
      }
      legs4(b, 1.6, 0.6, 0.22, -0.04, p.c, 0.06, 0.07)
    },
  },
]

/** Height of the light string along its length: two gentle swags. */
const swag = (x: number) => 0.36 - (1 - Math.pow((Math.abs(x) - 0.98) / 0.98, 2)) * 0.52

function bulbs(n: number) {
  const party = ['#FFC27E', '#FF9E8A', '#9FD8F0', '#C6E39A', '#D9B6FF']
  const shells = [C.butter, C.blush, C.sky, C.sage, C.lilac]
  const count = 12
  return Array.from({ length: count }, (_, i) => {
    const x = -1.78 + (3.56 * i) / (count - 1)
    return { x, y: swag(x) - 0.14, seq: i / (count - 1), glow: n === 2 ? party[i % 5] : n === 1 ? '#FFAF86' : '#FFD08C', base: n === 2 ? shells[i % 5] : undefined }
  })
}

const lights: ItemDef[] = [
  {
    id: 'floorlamp', name: 'Floor lamp', cat: 'lights', kind: 'floor', size: [1, 1], height: 3.5, glow: 'lamp',
    variants: [v('Cream', C.cream, C.cream, C.oak), v('Peach', C.peach, C.peach, C.walnut), v('Sage', C.sage, C.sage, C.birch), v('Butter', C.butter, C.butter, C.slate)],
    emitters: [lamp([0, 2.95, 0], 15, 8, 2.1)],
    build: (b, p) => {
      b.cyl(0.32, 0.36, 0.1, 0, 0, 0, p.c, { seg: 16, r: 0.04 })
      b.cyl(0.04, 0.045, 2.8, 0, 0.08, 0, p.c, { seg: 8 })
      b.lathe([[0.5, 0], [0.32, 0.76], [0, 0.76]], 0, 2.6, 0, p.a, { seg: 14, glow: '#FFC08A', power: 0.95 })
      b.lathe([[0, 0.03], [0.48, 0.02], [0.5, 0]], 0, 2.6, 0, p.a, { seg: 14, glow: '#FFE2B8', power: 1.2 })
    },
  },
  {
    id: 'lantern', name: 'Paper lantern', cat: 'lights', kind: 'floor', size: [1, 1], height: 1.7, glow: 'lamp',
    variants: [v('Milk', C.milk, C.oat, C.oak), v('Butter', C.butter, C.honey, C.oak), v('Blush', C.blush, C.rose, C.walnut)],
    emitters: [lamp([0, 0.95, 0], 10, 6, 1.9)],
    build: (b, p) => {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        b.bar([Math.sin(a) * 0.16, 0.36, Math.cos(a) * 0.16], [Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36], 0.03, p.c)
      }
      const prof: [number, number][] = []
      const rows = 12
      for (let i = 0; i <= rows; i++) {
        const t = i / rows
        prof.push([Math.sin(Math.PI * (0.1 + t * 0.8)) * (i % 2 ? 0.46 : 0.425), t * 1.3])
      }
      b.lathe([[0, 0], ...prof, [0, 1.3]], 0, 0.3, 0, p.a, { seg: 16, glow: '#FFC48E', power: 0.95 })
      b.cyl(0.14, 0.14, 0.05, 0, 1.59, 0, p.c, { seg: 12, r: 0.02 })
    },
  },
  {
    id: 'tablelamp', name: 'Table lamp', cat: 'lights', kind: 'small', size: [0.5, 0.5], height: 1.05, glow: 'lamp',
    variants: [v('Sage', C.cream, C.sage, C.oak), v('Clay', C.cream, C.clay, C.oak), v('Sky', C.milk, C.sky, C.oak), v('Rose', C.blush, C.milk, C.oak)],
    emitters: [lamp([0, 0.78, 0], 8, 5.5, 1.5)],
    build: (b, p) => {
      b.lathe([[0, 0], [0.13, 0], [0.19, 0.1], [0.19, 0.24], [0.1, 0.38], [0.04, 0.44], [0.04, 0.6], [0, 0.6]], 0, 0, 0, p.b, { seg: 12 })
      b.lathe([[0.31, 0], [0.19, 0.48], [0, 0.48]], 0, 0.52, 0, p.a, { seg: 12, glow: '#FFC08A', power: 0.95 })
      b.lathe([[0, 0.02], [0.29, 0.02], [0.31, 0]], 0, 0.52, 0, p.a, { seg: 12, glow: '#FFE2B8', power: 1.2 })
    },
  },
  {
    id: 'desklamp', name: 'Desk lamp', cat: 'lights', kind: 'small', size: [0.5, 0.5], height: 1.05, glow: 'lamp',
    variants: [v('Peach', C.peach, C.peach, C.slate), v('Mint', C.mint, C.mint, C.slate), v('Milk', C.milk, C.milk, C.oak), v('Honey', C.honey, C.honey, C.ink)],
    emitters: [{ at: [0, 0.68, 0.24], color: '#FFD9A6', power: 6, reach: 4.5, halo: 1.1 }],
    build: (b, p) => {
      b.cyl(0.17, 0.19, 0.07, 0, 0, -0.1, p.a, { seg: 12, r: 0.03 })
      b.bar([0, 0.05, -0.1], [0, 0.52, -0.24], 0.026, p.c)
      b.bar([0, 0.52, -0.24], [0, 0.92, 0.04], 0.026, p.c)
      b.ball(0.045, 0, 0.52, -0.24, p.a)
      b.lathe([[0.21, 0], [0.09, 0.22], [0.06, 0.28], [0, 0.28]], 0, 0.72, 0.12, p.a, { seg: 12, rx: -0.5 })
      b.lathe([[0, 0.0], [0.19, 0.0], [0.2, 0.03]], 0, 0.725, 0.12, C.cream, { seg: 12, rx: -0.5, glow: '#FFEBC8', power: 1.4 })
      b.ball(0.09, 0, 0.72, 0.13, C.cream, { glow: '#FFEBC8', power: 1.5 })
    },
  },
  {
    id: 'mushroom', name: 'Mushroom lamp', cat: 'lights', kind: 'small', size: [0.5, 0.5], height: 0.75, glow: 'lamp',
    variants: [v('Peach', C.peach, C.milk, C.oak), v('Milk', C.milk, C.milk, C.oak), v('Rose', C.rose, C.cream, C.oak), v('Lilac', C.lilac, C.milk, C.oak)],
    emitters: [{ at: [0, 0.52, 0], color: AMBER, power: 6, reach: 4.5, halo: 1.25 }],
    build: (b, p) => {
      b.lathe([[0, 0], [0.19, 0], [0.19, 0.05], [0.11, 0.14], [0.09, 0.4], [0, 0.4]], 0, 0, 0, p.b, { seg: 12, glow: '#FFC588', power: 0.55 })
      b.lathe([[0, 0], [0.27, 0], [0.31, 0.05], [0.29, 0.17], [0.2, 0.29], [0.08, 0.35], [0, 0.36]], 0, 0.36, 0, p.a, { seg: 14, glow: '#FFB877', power: 1.0 })
    },
  },
  {
    id: 'stringlights', name: 'String lights', cat: 'lights', kind: 'wall', size: [4, 0.75], height: 0.75, depth: 0.2, hang: 4.625, glow: 'string',
    variants: [v('Warm', C.butter, C.ink, C.ink), v('Peach', C.peach, C.walnut, C.walnut), v('Party', C.butter, C.ink, C.ink)],
    emitters: [{ at: [0, -0.35, 1.5], color: '#FFC27E', power: 7, reach: 7, halo: 0 }],
    sparks: (n) => bulbs(n).map(({ x, y, glow, seq }) => ({ at: [x, y, 0.1], color: glow, halo: 0.62, seq })),
    build: (b, p, n) => {
      const pts: [number, number, number][] = []
      for (let i = 0; i <= 24; i++) {
        const x = -1.94 + (3.88 * i) / 24
        pts.push([x, swag(x), 0.07])
      }
      b.rod(pts, 0.016, p.b, { seg: 48 })
      for (const x of [-1.94, 0, 1.94]) b.ball(0.045, x, swag(x), 0.05, p.c)
      for (const { x, y, glow, base, seq } of bulbs(n)) {
        b.cyl(0.03, 0.035, 0.06, x, y + 0.06, 0.07, p.b, { seg: 6, r: 0.01 })
        b.ball(0.082, x, y, 0.08, base ?? p.a, { s: [1, 1.2, 1], glow, power: 1.6, seq })
      }
    },
  },
  {
    id: 'sconce', name: 'Wall lamp', cat: 'lights', kind: 'wall', size: [1, 1], height: 1, depth: 0.5, hang: 3.5, glow: 'lamp',
    variants: [v('Cream', C.cream, C.oak, C.oak), v('Butter', C.butter, C.slate, C.slate), v('Blush', C.blush, C.walnut, C.walnut)],
    emitters: [lamp([0, 0.12, 0.42], 8, 5.5, 1.5)],
    build: (b, p) => {
      b.cyl(0.15, 0.15, 0.07, 0, -0.32, 0.035, p.c, { seg: 12, rx: Math.PI / 2, r: 0.025 })
      b.rod([[0, -0.28, 0.06], [0, -0.3, 0.2], [0, -0.22, 0.28], [0, -0.05, 0.28]], 0.026, p.c)
      b.lathe([[0.29, 0], [0.19, 0.44], [0, 0.44]], 0, -0.1, 0.28, p.a, { seg: 12, glow: '#FFC08A', power: 0.95 })
      b.lathe([[0, 0.02], [0.27, 0.02], [0.29, 0]], 0, -0.1, 0.28, p.a, { seg: 12, glow: '#FFE2B8', power: 1.2 })
    },
  },
]

const plants: ItemDef[] = [
  {
    id: 'monstera', name: 'Big leafy plant', cat: 'plants', kind: 'floor', size: [1, 1], height: 2.4,
    variants: [v('Clay pot', C.clay, C.fern, C.leaf), v('Milk pot', C.milk, C.fern, C.leaf), v('Sky pot', C.sky, C.leaf, C.leafLight)],
    build: (b, p) => {
      b.lathe([[0, 0], [0.24, 0], [0.34, 0.5], [0.38, 0.5], [0.38, 0.62], [0.32, 0.62], [0.31, 0.55], [0, 0.55]], 0, 0, 0, p.a, { seg: 14 })
      b.cyl(0.3, 0.3, 0.04, 0, 0.53, 0, C.cocoa, { seg: 12, r: 0.01 })
      const n = 9
      for (let i = 0; i < n; i++) {
        const a = i * 2.4
        const ring = i / n
        const out = 0.2 - ring * 0.12
        const h = 0.95 + ring * 0.95
        const [x, z] = [Math.sin(a) * out, Math.cos(a) * out]
        b.rod([[0, 0.55, 0], [x * 0.45, h * 0.75, z * 0.45], [x, h, z]], 0.022, p.c)
        b.leaf(0.62 - ring * 0.08, 0.52, x, h, z, a, 0.7 + ring * 0.45, i % 2 ? p.b : p.c, 0.95)
      }
    },
  },
  {
    id: 'figtree', name: 'Little tree', cat: 'plants', kind: 'floor', size: [1, 1], height: 3.4,
    variants: [v('Oat pot', C.oat, C.leaf, C.walnut), v('Peach pot', C.peach, C.moss, C.walnut), v('Blossom', C.milk, C.blush, C.cocoa)],
    build: (b, p) => {
      b.box(0.7, 0.62, 0.7, 0, 0, 0, p.a, { r: 0.1 })
      b.box(0.58, 0.04, 0.58, 0, 0.6, 0, C.cocoa, { r: 0.01 })
      b.rod([[0, 0.6, 0], [0.05, 1.3, 0.02], [-0.03, 2.1, 0]], 0.055, p.c)
      b.rod([[0.03, 1.4, 0.02], [0.2, 1.85, 0.1], [0.26, 2.2, 0.12]], 0.035, p.c)
      b.ball(0.56, -0.06, 2.62, -0.02, p.b, { s: [1, 0.92, 1] })
      b.ball(0.38, 0.28, 2.3, 0.16, p.b, { ry: 0.6 })
      b.ball(0.34, -0.32, 2.22, 0.12, p.b, { ry: 1.2 })
      b.ball(0.32, 0.1, 3.02, 0.06, p.b, { ry: 0.3 })
    },
  },
  {
    id: 'succulent', name: 'Succulent', cat: 'plants', kind: 'small', size: [0.5, 0.5], height: 0.5,
    variants: [v('Blush pot', C.blush, C.sage, C.moss), v('Milk pot', C.milk, C.leaf, C.fern), v('Butter pot', C.butter, C.mint, C.sage)],
    build: (b, p) => {
      b.cyl(0.2, 0.15, 0.24, 0, 0, 0, p.a, { seg: 12, r: 0.03 })
      b.cyl(0.16, 0.16, 0.03, 0, 0.225, 0, C.cocoa, { seg: 10, r: 0.01 })
      for (let i = 0; i < 6; i++) b.leaf(0.25, 0.15, 0, 0.24, 0, (i / 6) * Math.PI * 2, 0.55, p.b, 0.15)
      for (let i = 0; i < 5; i++) b.leaf(0.21, 0.13, 0, 0.26, 0, (i / 5) * Math.PI * 2 + 0.5, 1.05, p.c, 0.1)
    },
  },
  {
    id: 'flowers', name: 'Vase of flowers', cat: 'plants', kind: 'small', size: [0.5, 0.5], height: 0.95,
    variants: [v('Peach', C.sky, C.peach, C.butter), v('Lilac', C.milk, C.lilac, C.butter), v('Butter', C.clay, C.butter, C.honey), v('Rose', C.mint, C.rose, C.cream)],
    build: (b, p) => {
      b.lathe([[0, 0], [0.12, 0], [0.18, 0.13], [0.15, 0.28], [0.08, 0.36], [0.1, 0.42], [0, 0.41]], 0, 0, 0, p.a, { seg: 12 })
      const heads: [number, number, number][] = [[0, 0.86, 0], [0.17, 0.74, 0.07], [-0.16, 0.76, 0.05], [0.04, 0.7, 0.18], [-0.05, 0.78, -0.16]]
      heads.forEach(([x, y, z], i) => {
        b.bar([x * 0.2, 0.36, z * 0.2], [x, y, z], 0.012, C.moss, { seg: 5 })
        b.ball(0.1, x, y, z, p.b, { s: [1, 0.72, 1], ry: i })
        b.ball(0.042, x, y + 0.06, z, p.c)
      })
      b.leaf(0.26, 0.12, 0, 0.4, 0, 1.1, 0.7, C.leaf, 0.4)
      b.leaf(0.26, 0.12, 0, 0.4, 0, 4.0, 0.8, C.leaf, 0.4)
    },
  },
  {
    id: 'hangingplant', name: 'Hanging plant', cat: 'plants', kind: 'wall', size: [1, 2], height: 2, depth: 0.9, hang: 3.8,
    variants: [v('Milk pot', C.milk, C.leaf, C.oak), v('Clay pot', C.clay, C.fern, C.walnut), v('Lilac pot', C.lilac, C.leafLight, C.oak)],
    build: (b, p) => {
      b.box(0.1, 0.4, 0.05, 0, 0.55, 0.025, p.c, { r: 0.02 })
      b.bar([0, 0.88, 0.03], [0, 0.88, 0.5], 0.025, p.c)
      b.bar([0, 0.62, 0.03], [0, 0.88, 0.34], 0.02, p.c)
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        b.bar([0, 0.88, 0.46], [Math.sin(a) * 0.24, 0.24, 0.46 + Math.cos(a) * 0.24], 0.01, C.oat, { seg: 4 })
      }
      b.lathe([[0, 0], [0.15, 0.02], [0.25, 0.16], [0.27, 0.3], [0.22, 0.3], [0, 0.26]], 0, -0.04, 0.46, p.a, { seg: 12 })
      b.ball(0.2, 0, 0.28, 0.46, p.b, { s: [1.1, 0.6, 1.1] })
      const vines = [[0.6, 0.85], [1.7, 0.55], [-0.5, 1.0], [-1.6, 0.7], [0.1, 0.65]]
      vines.forEach(([a, len], k) => {
        const [sx, sz] = [Math.sin(a), Math.cos(a)]
        const px = (t: number) => sx * (0.2 + 0.13 * Math.min(1, t * 3))
        const pz = (t: number) => 0.46 + sz * (0.2 + 0.13 * Math.min(1, t * 3))
        b.rod([[px(0), 0.26, pz(0)], [px(0.33), 0.12, pz(0.33)], [px(1), 0.1 - len, pz(1)]], 0.012, C.moss)
        const m = Math.round(len / 0.16)
        for (let i = 0; i < m; i++) {
          const t = i / m
          b.ball(0.075, px(0.33) + (i % 2 ? 0.05 : -0.05), 0.08 - len * t, pz(0.33) + (k % 2 ? 0.02 : -0.02), i % 3 ? p.b : C.leafLight, { seg: 0, s: [1, 0.7, 1], ry: i })
        }
      })
    },
  },
]

const frame = (b: Builder, w: number, h: number, x: number, y: number, wood: string, paper: string, z = 0) => {
  b.box(w, h, 0.09, x, y - h / 2, 0.045 + z, wood, { r: 0.03 })
  b.box(w - 0.14, h - 0.14, 0.03, x, y - h / 2 + 0.07, 0.09 + z, paper, { r: 0 })
}

const pane = (b: Builder, w: number, h: number, x = 0) => {
  b.box(w, h, 0.03, x, -h / 2, 0.03, C.sky, { r: 0, sky: true })
}

const wall: ItemDef[] = [
  {
    id: 'window', name: 'Window', cat: 'wall', kind: 'wall', size: [2, 2], height: 2, depth: 0.3, hang: 3.25,
    variants: [v('Milk', C.milk, C.milk, C.milk), v('Oak', C.oak, C.birch, C.oak), v('Sage', C.sage, C.sage, C.milk), v('Dusk', C.dusk, C.dusk, C.milk)],
    build: (b, p) => {
      pane(b, 1.7, 1.8)
      for (const s of [-1, 1]) {
        b.box(0.15, 1.98, 0.16, s * 0.88, -0.99, 0.08, p.a, { r: 0.045 })
        b.box(1.9, 0.15, 0.16, 0, s * 0.9 - 0.075, 0.08, p.a, { r: 0.045 })
      }
      b.box(0.08, 1.8, 0.1, 0, -0.9, 0.08, p.a, { r: 0.03 })
      b.box(1.7, 0.08, 0.1, 0, -0.04, 0.08, p.a, { r: 0.03 })
      b.box(2, 0.1, 0.3, 0, -1.04, 0.15, p.b, { r: 0.04 })
    },
  },
  {
    id: 'widewindow', name: 'Curtain window', cat: 'wall', kind: 'wall', size: [4, 2.5], height: 2.5, depth: 0.35, hang: 3.25,
    variants: [v('Cream', C.milk, C.cream, C.oak), v('Peach', C.milk, C.peach, C.oak), v('Sage', C.oak, C.sage, C.walnut), v('Lilac', C.milk, C.lilac, C.birch)],
    build: (b, p) => {
      pane(b, 2.5, 1.9)
      for (const s of [-1, 1]) {
        b.box(0.14, 2.06, 0.16, s * 1.26, -1.03, 0.08, p.a, { r: 0.045 })
        b.box(2.66, 0.14, 0.16, 0, s * 0.96 - 0.07, 0.08, p.a, { r: 0.045 })
        b.box(0.08, 1.9, 0.1, s * 0.42, -0.95, 0.08, p.a, { r: 0.03 })
        const folds = 5
        for (let i = 0; i < folds; i++) {
          const w = 0.17
          b.box(w, 2.24, 0.16, s * (1.14 + i * 0.145), -1.18, 0.2 + (i % 2) * 0.05, p.b, { r: 0.07 })
        }
        b.ball(0.085, s * 1.94, 1.12, 0.22, p.c)
      }
      b.bar([-1.92, 1.12, 0.22], [1.92, 1.12, 0.22], 0.035, p.c)
    },
  },
  {
    id: 'poster', name: 'Poster', cat: 'wall', kind: 'wall', size: [1, 1.5], height: 1.5, depth: 0.12, hang: 3.25,
    variants: [v('Sunrise', C.milk, C.peach, C.birch), v('Hills', C.milk, C.sage, C.walnut), v('Moon', C.dusk, C.butter, C.milk), v('Shapes', C.cream, C.rose, C.oak)],
    build: (b, p, n) => {
      frame(b, 0.92, 1.36, 0, 0, p.c, p.a)
      const z = 0.115
      const disc = (r: number, x: number, y: number, c: string, dz = 0) =>
        b.cyl(r, r, 0.02, x, y - 0.01, z + dz, c, { seg: 20, rx: Math.PI / 2, r: 0.002 })
      if (n === 0) {
        disc(0.22, 0, 0.12, C.peach)
        b.box(0.74, 0.16, 0.02, 0, -0.18, z + 0.012, C.clay, { r: 0 })
        b.box(0.74, 0.16, 0.02, 0, -0.35, z + 0.012, C.rose, { r: 0 })
        b.box(0.74, 0.1, 0.02, 0, -0.46, z + 0.012, C.plum, { r: 0 })
      } else if (n === 1) {
        disc(0.1, 0.18, 0.34, C.honey)
        b.ball(0.3, -0.12, -0.28, z - 0.02, C.sage, { s: [0.8, 0.9, 0.08] })
        b.ball(0.28, 0.13, -0.38, z, C.moss, { s: [0.85, 0.8, 0.08] })
        b.box(0.74, 0.16, 0.03, 0, -0.56, z + 0.012, C.fern, { r: 0 })
      } else if (n === 2) {
        disc(0.24, 0, 0.1, C.butter)
        disc(0.21, 0.09, 0.15, C.dusk, 0.012)
        for (const [x, y] of [[-0.24, 0.42], [0.26, -0.2], [-0.2, -0.34], [0.12, -0.44]]) disc(0.025, x, y, C.milk)
      } else {
        disc(0.17, -0.12, 0.28, C.rose)
        b.box(0.3, 0.3, 0.02, 0.14, -0.14, z + 0.006, C.sky, { r: 0 })
        disc(0.13, -0.14, -0.28, C.honey, 0.008)
        b.box(0.12, 0.44, 0.02, 0.2, 0.08, z + 0.014, C.moss, { r: 0 })
      }
    },
  },
  {
    id: 'frames', name: 'Picture trio', cat: 'wall', kind: 'wall', size: [2, 1.5], height: 1.5, depth: 0.12, hang: 3.25,
    variants: [v('Oak', C.oak, C.peach, C.sage), v('Milk', C.milk, C.sky, C.butter), v('Walnut', C.walnut, C.rose, C.mint)],
    build: (b, p) => {
      frame(b, 0.82, 1.1, -0.5, 0.1, p.a, C.milk)
      frame(b, 0.72, 0.6, 0.38, 0.36, p.a, C.cream)
      frame(b, 0.6, 0.64, 0.32, -0.38, p.a, C.milk)
      b.ball(0.2, -0.5, 0.2, 0.11, p.b, { s: [1, 1.2, 0.08], seg: 2 })
      b.box(0.36, 0.1, 0.02, -0.5, -0.22, 0.115, p.c, { r: 0 })
      b.ball(0.14, 0.38, 0.36, 0.11, p.c, { s: [1.3, 0.8, 0.1], seg: 2 })
      b.box(0.24, 0.24, 0.02, 0.32, -0.5, 0.115, p.b, { r: 0, rz: 0.6 })
    },
  },
  {
    id: 'mirror', name: 'Round mirror', cat: 'wall', kind: 'wall', size: [1.5, 1.5], height: 1.5, depth: 0.12, hang: 3.25,
    variants: [v('Oak', C.oak, C.oak, C.oak), v('Milk', C.milk, C.milk, C.milk), v('Honey', C.honey, C.honey, C.honey)],
    build: (b, p) => {
      b.cyl(0.66, 0.66, 0.05, 0, -0.025, 0.05, '#D5E3EA', { seg: 28, rx: Math.PI / 2, r: 0.01 })
      b.box(0.1, 1.0, 0.012, -0.12, -0.5, 0.082, '#EAF3F6', { r: 0, rz: -0.6 })
      b.box(0.04, 0.8, 0.012, 0.1, -0.4, 0.082, '#EAF3F6', { r: 0, rz: -0.6 })
      b.ring(0.66, 0.06, 0, 0, 0.06, p.a, { seg: 28 })
    },
  },
  {
    id: 'wallshelf', name: 'Wall shelf', cat: 'wall', kind: 'wall', size: [2, 0.5], height: 0.5, depth: 0.8, hang: 3,
    variants: [v('Oak', C.oak, C.oak, C.walnut), v('Milk', C.milk, C.milk, C.birch), v('Walnut', C.walnut, C.walnut, C.honey), v('Peach', C.peach, C.peach, C.oak)],
    tops: [{ x: 0, z: 0.4, w: 2, d: 0.5, y: 0.1 }],
    build: (b, p) => {
      b.box(1.96, 0.11, 0.74, 0, -0.01, 0.38, p.a, { r: 0.045 })
      for (const s of [-1, 1]) {
        b.box(0.08, 0.34, 0.08, s * 0.66, -0.24, 0.05, p.c, { r: 0.03 })
        b.bar([s * 0.66, -0.2, 0.06], [s * 0.66, 0, 0.5], 0.028, p.c)
      }
    },
  },
]

const kitchen: ItemDef[] = [
  {
    id: 'counter', name: 'Counter', cat: 'kitchen', kind: 'floor', size: [2, 1], height: 1.8,
    variants: [v('Sage', C.sage, C.birch, C.honey), v('Milk', C.milk, C.oak, C.oak), v('Peach', C.peach, C.milk, C.milk), v('Dusk', C.dusk, C.milk, C.butter)],
    tops: [{ x: 0, z: 0, w: 2, d: 1, y: 1.8 }],
    build: (b, p) => {
      b.box(1.92, 0.2, 0.74, 0, 0, -0.08, C.slate, { r: 0.02 })
      b.box(1.98, 1.5, 0.86, 0, 0.16, -0.05, p.a, { r: 0.04 })
      b.box(2, 0.14, 0.98, 0, 1.66, 0, p.b, { r: 0.045 })
      for (const s of [-1, 1]) {
        b.box(0.9, 0.36, 0.06, s * 0.49, 1.22, 0.39, p.a, { r: 0.028 })
        b.box(0.9, 0.94, 0.06, s * 0.49, 0.24, 0.39, p.a, { r: 0.028 })
        b.box(0.36, 0.05, 0.06, s * 0.49, 1.39, 0.45, p.c, { r: 0.02 })
        b.box(0.05, 0.3, 0.06, s * 0.14, 0.8, 0.45, p.c, { r: 0.02 })
      }
    },
  },
  {
    id: 'sinkunit', name: 'Sink', cat: 'kitchen', kind: 'floor', size: [2, 1], height: 1.8,
    variants: [v('Sage', C.sage, C.birch, C.honey), v('Milk', C.milk, C.oak, C.oak), v('Peach', C.peach, C.milk, C.milk), v('Dusk', C.dusk, C.milk, C.butter)],
    tops: [{ x: 0.75, z: 0, w: 0.5, d: 1, y: 1.8 }],
    build: (b, p) => {
      b.box(1.92, 0.2, 0.74, 0, 0, -0.08, C.slate, { r: 0.02 })
      b.box(1.98, 1.5, 0.86, 0, 0.16, -0.05, p.a, { r: 0.04 })
      b.box(2, 0.14, 0.98, 0, 1.66, 0, p.b, { r: 0.045 })
      b.box(1.18, 0.1, 0.76, -0.3, 1.74, 0.02, C.milk, { r: 0.045 })
      b.box(0.98, 0.03, 0.56, -0.3, 1.83, 0.02, '#C9D3D8', { r: 0.012 })
      b.rod([[-0.3, 1.8, -0.36], [-0.3, 2.3, -0.36], [-0.3, 2.42, -0.22], [-0.3, 2.3, -0.06]], 0.04, C.slate)
      for (const s of [-1, 1]) b.cyl(0.05, 0.05, 0.1, -0.3 + s * 0.2, 1.82, -0.36, C.slate, { seg: 8, r: 0.02 })
      for (const s of [-1, 1]) {
        b.box(0.9, 1.34, 0.06, s * 0.49, 0.24, 0.39, p.a, { r: 0.028 })
        b.box(0.05, 0.34, 0.06, s * 0.14, 1.05, 0.45, p.c, { r: 0.02 })
      }
    },
  },
  {
    id: 'stove', name: 'Oven', cat: 'kitchen', kind: 'floor', size: [1, 1], height: 1.86, glow: 'lamp',
    variants: [v('Milk', C.milk, C.ink, C.honey), v('Mint', C.mint, C.ink, C.milk), v('Rose', C.rose, C.ink, C.cream)],
    tops: [{ x: 0, z: 0, w: 1, d: 1, y: 1.86 }],
    emitters: [{ at: [0, 0.8, 0.8], color: AMBER, power: 3, reach: 3, halo: 0.9 }],
    build: (b, p) => {
      b.box(0.84, 0.16, 0.72, 0, 0, -0.06, C.slate, { r: 0.02 })
      b.box(0.96, 1.66, 0.88, 0, 0.1, -0.03, p.a, { r: 0.07 })
      b.box(0.98, 0.08, 0.94, 0, 1.74, 0, p.b, { r: 0.035 })
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.ring(0.13, 0.022, sx * 0.23, 1.83, sz * 0.21, C.slate, { rx: Math.PI / 2, seg: 14 })
      b.box(0.8, 0.84, 0.07, 0, 0.36, 0.41, p.a, { r: 0.032 })
      b.box(0.56, 0.44, 0.03, 0, 0.5, 0.45, C.ink, { r: 0.01, glow: '#FF9F4F', power: 0.95 })
      b.box(0.64, 0.05, 0.07, 0, 1.08, 0.48, p.c, { r: 0.02 })
      for (let i = 0; i < 4; i++) b.cyl(0.055, 0.055, 0.06, -0.3 + i * 0.2, 1.42, 0.43, p.c, { seg: 10, rx: Math.PI / 2, r: 0.015 })
    },
  },
  {
    id: 'fridge', name: 'Fridge', cat: 'kitchen', kind: 'floor', size: [1, 1], height: 3.3,
    variants: [v('Mint', C.mint, C.milk, C.slate), v('Butter', C.butter, C.milk, C.slate), v('Blush', C.blush, C.milk, C.slate), v('Milk', C.milk, C.cream, C.slate)],
    tops: [{ x: 0, z: 0, w: 1, d: 1, y: 3.3 }],
    build: (b, p) => {
      b.box(0.94, 3.2, 0.84, 0, 0.1, -0.06, p.a, { r: 0.15 })
      b.box(0.9, 0.98, 0.12, 0, 2.22, 0.36, p.a, { r: 0.055 })
      b.box(0.9, 1.96, 0.12, 0, 0.2, 0.36, p.a, { r: 0.055 })
      b.box(0.06, 0.4, 0.08, -0.32, 2.34, 0.45, p.c, { r: 0.025 })
      b.box(0.06, 0.6, 0.08, -0.32, 1.44, 0.45, p.c, { r: 0.025 })
      b.box(0.2, 0.2, 0.02, 0.16, 1.6, 0.425, C.butter, { r: 0, rz: 0.1 })
      b.box(0.16, 0.2, 0.02, 0.22, 1.32, 0.425, C.peach, { r: 0, rz: -0.12 })
      legs4(b, 0.66, 0.56, 0.12, -0.05, p.c, 0.05)
    },
  },
  {
    id: 'wallcabinet', name: 'Wall cabinet', cat: 'kitchen', kind: 'wall', size: [2, 1.5], height: 1.5, depth: 0.72, hang: 3.75, glow: 'lamp',
    variants: [v('Sage', C.sage, C.birch, C.honey), v('Milk', C.milk, C.oak, C.oak), v('Peach', C.peach, C.milk, C.milk), v('Dusk', C.dusk, C.milk, C.butter)],
    emitters: [{ at: [0, -0.98, 0.42], color: '#FFD3A0', power: 5, reach: 4, halo: 0 }],
    build: (b, p) => {
      b.box(1.98, 1.42, 0.62, 0, -0.7, 0.31, p.a, { r: 0.045 })
      for (const s of [-1, 1]) {
        b.box(0.92, 1.26, 0.06, s * 0.49, -0.62, 0.64, p.a, { r: 0.028 })
        b.box(0.05, 0.28, 0.06, s * 0.13, -0.54, 0.69, p.c, { r: 0.02 })
      }
      b.box(1.7, 0.05, 0.1, 0, -0.74, 0.5, C.cream, { r: 0.02, glow: '#FFE3B8', power: 1.4 })
    },
  },
]

const small: ItemDef[] = [
  {
    id: 'tv', name: 'TV', cat: 'small', kind: 'small', size: [2, 0.5], height: 1.35, glow: 'screen',
    variants: [v('Ink', C.ink, C.slate, C.ink), v('Milk', C.milk, C.oat, C.oat), v('Peach', C.peach, C.oak, C.oak)],
    emitters: [{ at: [0, 0.72, 0.85], color: '#FFB59A', power: 7, reach: 5, halo: 1.5 }],
    build: (b, p) => {
      b.box(0.8, 0.06, 0.34, 0, 0, 0, p.c, { r: 0.025 })
      b.box(0.16, 0.16, 0.1, 0, 0.04, -0.02, p.c, { r: 0.03 })
      b.box(1.92, 1.18, 0.14, 0, 0.16, 0, p.a, { r: 0.06 })
      const off = '#4A4556'
      const z = 0.07
      const bands = ['#7C6BB0', '#C77FA6', '#FF9E86', '#FFC58A']
      bands.forEach((c, i) => b.box(1.74, 0.21, 0.02, 0, 0.99 - i * 0.2, z, off, { r: 0, glow: c, power: 1 }))
      b.cyl(0.2, 0.2, 0.02, 0.24, 0.5, z + 0.012, off, { seg: 20, rx: Math.PI / 2, r: 0.002, glow: '#FFF0C0', power: 1.15 })
      b.box(1.74, 0.2, 0.02, 0, 0.23, z + 0.024, off, { r: 0, glow: '#5E5B9E', power: 0.9 })
      b.box(0.34, 0.03, 0.02, 0.24, 0.34, z + 0.034, off, { r: 0, glow: '#FFD9A0', power: 1 })
      b.box(0.22, 0.03, 0.02, 0.28, 0.28, z + 0.034, off, { r: 0, glow: '#FFC08A', power: 1 })
    },
  },
  {
    id: 'monitor', name: 'Monitor', cat: 'small', kind: 'small', size: [1, 0.5], height: 1.1, glow: 'screen',
    variants: [v('Milk', C.milk, C.oat, C.oat), v('Ink', C.ink, C.slate, C.slate), v('Sky', C.sky, C.milk, C.milk)],
    emitters: [{ at: [0, 0.64, 0.6], color: '#A9B8FF', power: 4, reach: 4, halo: 1.1 }],
    build: (b, p) => {
      b.cyl(0.2, 0.24, 0.05, 0, 0, -0.04, p.b, { seg: 14, r: 0.02 })
      b.box(0.1, 0.34, 0.07, 0, 0.03, -0.1, p.b, { r: 0.03 })
      b.box(1.14, 0.78, 0.1, 0, 0.3, -0.02, p.a, { r: 0.045 })
      const off = '#4A4556'
      b.box(1.02, 0.66, 0.02, 0, 0.36, 0.03, off, { r: 0, glow: '#3E4A86', power: 1.1 })
      const lines: [number, number, string][] = [[0, 0.42, '#FFB48A'], [0.1, 0.52, '#9FD6E8'], [0.1, 0.34, '#D8C2FF'], [0.2, 0.44, '#B9E0A6'], [0.1, 0.28, '#FFD98F'], [0, 0.36, '#FFB48A']]
      lines.forEach(([x, w, c], i) => b.box(w, 0.045, 0.02, -0.42 + x + w / 2, 0.92 - i * 0.092, 0.042, off, { r: 0, glow: c, power: 1.2 }))
    },
  },
  {
    id: 'laptop', name: 'Laptop', cat: 'small', kind: 'small', size: [1, 0.5], height: 0.62, glow: 'screen',
    variants: [v('Milk', C.milk, C.oat, C.oat), v('Slate', C.slate, C.ink, C.ink), v('Blush', C.blush, C.milk, C.milk)],
    emitters: [{ at: [0, 0.4, 0.3], color: '#FFD2B0', power: 3, reach: 3.5, halo: 0.85 }],
    build: (b, p) => {
      b.box(0.84, 0.05, 0.54, 0, 0, 0.02, p.a, { r: 0.022 })
      b.box(0.68, 0.012, 0.26, 0, 0.05, -0.04, p.b, { r: 0 })
      b.box(0.24, 0.012, 0.12, 0, 0.05, 0.19, p.b, { r: 0 })
      const t = -0.22
      const put = (w: number, h: number, x: number, y: number, dz: number, c: string, glow?: string) =>
        b.box(w, h, 0.03, x, 0.05 + 0.27 * Math.cos(t) + y * Math.cos(t) - h / 2, -0.25 + (0.27 + y) * Math.sin(t) + dz, c, { r: glow ? 0 : 0.014, rx: t, glow, power: 1.05 })
      put(0.84, 0.54, 0, 0, 0, p.a)
      const off = '#4A4556'
      put(0.74, 0.43, 0, 0, 0.012, off, '#FFE7D0')
      put(0.24, 0.24, -0.2, 0.03, 0.022, off, '#FFAE8C')
      put(0.3, 0.05, 0.14, 0.12, 0.022, off, '#8C7BB8')
      put(0.3, 0.05, 0.14, 0.03, 0.022, off, '#B7D6C2')
      put(0.2, 0.05, 0.09, -0.06, 0.022, off, '#A9C7E8')
    },
  },
  {
    id: 'mug', name: 'Mug', cat: 'small', kind: 'small', size: [0.5, 0.5], height: 0.3,
    variants: [v('Peach', C.peach, C.milk, C.cocoa), v('Sky', C.sky, C.milk, C.cocoa), v('Milk', C.milk, C.milk, C.sage), v('Moss', C.moss, C.milk, C.cocoa)],
    build: (b, p) => {
      b.lathe([[0, 0], [0.12, 0], [0.15, 0.03], [0.155, 0.3], [0.13, 0.3], [0.125, 0.24], [0, 0.24]], 0, 0, 0, p.a, { seg: 14 })
      b.cyl(0.128, 0.128, 0.02, 0, 0.235, 0, p.c, { seg: 12, r: 0.004 })
      b.ring(0.08, 0.025, 0.17, 0.15, 0, p.a, { seg: 12 })
    },
  },
  {
    id: 'books', name: 'Book stack', cat: 'small', kind: 'small', size: [0.5, 0.5], height: 0.34,
    variants: [v('Peach', C.peach, C.sage, C.butter), v('Sky', C.sky, C.milk, C.rose), v('Lilac', C.lilac, C.honey, C.mint)],
    build: (b, p) => {
      const book = (w: number, h: number, d: number, y: number, ry: number, c: string) => {
        b.box(w, h, d, 0, y, 0, c, { r: 0.018, ry, seg: 1 })
        b.box(w - 0.03, h * 0.6, d + 0.004, 0.02, y + h * 0.2, 0, C.milk, { r: 0, ry })
      }
      book(0.46, 0.12, 0.36, 0, 0.1, p.a)
      book(0.42, 0.1, 0.33, 0.12, -0.18, p.b)
      book(0.36, 0.11, 0.28, 0.22, 0.28, p.c)
    },
  },
  {
    id: 'kettle', name: 'Kettle', cat: 'small', kind: 'small', size: [0.5, 0.5], height: 0.62,
    variants: [v('Rose', C.rose, C.walnut, C.milk), v('Milk', C.milk, C.oak, C.oak), v('Dusk', C.dusk, C.birch, C.milk)],
    build: (b, p) => {
      b.lathe([[0, 0], [0.2, 0], [0.23, 0.08], [0.2, 0.26], [0.12, 0.36], [0, 0.37]], 0, 0, 0, p.a, { seg: 14 })
      b.ball(0.04, 0, 0.4, 0, p.b)
      b.rod([[-0.16, 0.3, 0], [-0.13, 0.5, 0], [0, 0.58, 0], [0.13, 0.5, 0], [0.16, 0.3, 0]], 0.024, p.b)
      b.bar([0.18, 0.18, 0], [0.32, 0.34, 0], 0.032, p.a)
    },
  },
  {
    id: 'cat', name: 'Sleepy cat', cat: 'small', kind: 'small', size: [1, 0.5], height: 0.42,
    variants: [v('Ginger', '#EDB283', C.cream, C.rose), v('Grey', '#A9A4B0', C.milk, C.blush), v('Milk', C.milk, C.oat, C.blush), v('Ink', '#625B6E', '#7B7488', C.rose)],
    build: (b, p) => {
      b.ball(0.34, 0.04, 0.195, -0.02, p.a, { s: [1.15, 0.58, 0.82], seg: 2 })
      b.ball(0.2, -0.29, 0.2, 0.12, p.a, { s: [1.08, 0.86, 0.92], seg: 2 })
      for (const s of [-1, 1]) {
        b.lathe([[0.07, 0], [0, 0.13]], -0.29 + s * 0.11, 0.33, 0.1, p.a, { seg: 4, rz: -s * 0.25, ry: 0.78 })
        b.box(0.07, 0.016, 0.02, -0.29 + s * 0.085, 0.21, 0.298, C.ink, { r: 0, rz: s * 0.25 })
      }
      b.ball(0.075, -0.29, 0.15, 0.275, p.b, { s: [1.2, 0.72, 0.6] })
      b.ball(0.022, -0.29, 0.18, 0.315, p.c, { seg: 0 })
      b.rod([[0.36, 0.08, -0.06], [0.42, 0.07, 0.14], [0.2, 0.06, 0.28], [-0.06, 0.06, 0.29]], 0.052, p.a)
      b.ball(0.056, -0.08, 0.06, 0.29, p.b)
    },
  },
]

const rugs: ItemDef[] = [
  {
    id: 'rug', name: 'Striped rug', cat: 'rugs', kind: 'rug', size: [4, 3], height: 0.05,
    variants: [v('Peach', C.cream, C.peach, C.clay), v('Sage', C.cream, C.sage, C.moss), v('Dusk', C.milk, C.sky, C.dusk), v('Plum', C.blush, C.lilac, C.plum)],
    build: (b, p) => {
      b.box(3.7, 0.05, 2.76, 0, 0, 0, p.a, { r: 0.02 })
      for (const s of [-1, 1]) {
        b.box(0.34, 0.012, 2.72, s * 1.42, 0.046, 0, p.b, { r: 0 })
        b.box(0.09, 0.012, 2.72, s * 1.08, 0.046, 0, p.c, { r: 0 })
        for (let i = 0; i < 11; i++) b.box(0.12, 0.03, 0.06, s * 1.9, 0.005, -1.25 + i * 0.25, p.a, { r: 0 })
      }
      b.box(0.5, 0.012, 2.72, 0, 0.046, 0, p.b, { r: 0 })
    },
  },
  {
    id: 'roundrug', name: 'Round rug', cat: 'rugs', kind: 'rug', size: [3, 3], height: 0.05,
    variants: [v('Butter', C.butter, C.cream, C.honey), v('Blush', C.blush, C.milk, C.rose), v('Mint', C.mint, C.cream, C.sage), v('Lilac', C.lilac, C.milk, C.plum)],
    build: (b, p) => {
      const rings: [number, string][] = [[1.44, p.a], [1.2, p.b], [0.94, p.a], [0.5, p.c], [0.4, p.b]]
      rings.forEach(([r, c], i) => b.cyl(r, r, 0.05, 0, i * 0.008, 0, c, { seg: 36, r: 0.012 }))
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
