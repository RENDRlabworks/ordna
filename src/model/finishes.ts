
type Draw = (g: CanvasRenderingContext2D, s: number) => void

export interface Finish {
  id: string
  name: string
  /** Base colour, also used for the cut edges of the room. */
  base: string
  /** Slightly deeper tone for skirting and rims. */
  trim: string
  /** Pattern drawn on a square that covers `tiles` floor tiles. */
  draw?: Draw
  tiles?: number
}

const fill = (g: CanvasRenderingContext2D, s: number, c: string) => {
  g.fillStyle = c
  g.fillRect(0, 0, s, s)
}

/** Small seeded noise so patterns look the same everywhere. */
function rng(seed: number) {
  let t = seed
  return () => {
    t = (t * 16807) % 2147483647
    return (t - 1) / 2147483646
  }
}

function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.max(0, Math.min(255, Math.round(c + amount * 255))))
  return `rgb(${ch.join(',')})`
}

const plain = (id: string, name: string, base: string, trim: string): Finish => ({ id, name, base, trim })

export const WALLS: Finish[] = [
  plain('cream', 'Cream', '#F7EBDA', '#FFF9EF'),
  plain('blush', 'Blush', '#F2CFC4', '#FCEDE4'),
  plain('sage', 'Sage', '#C3D2B8', '#EEF1E2'),
  plain('sky', 'Sky', '#C2D7E4', '#F1F5F4'),
  plain('lilac', 'Lilac', '#D6CCE6', '#F4EFF6'),
  plain('clay', 'Clay', '#DDA98D', '#F8E6D8'),
  {
    ...plain('stripes', 'Candy stripe', '#F8ECDD', '#FFF9EF'), tiles: 2,
    draw: (g, s) => {
      fill(g, s, '#F8ECDD')
      g.fillStyle = '#F3CDB8'
      for (let i = 0; i < 4; i++) g.fillRect((i * s) / 4, 0, s / 8, s)
    },
  },
  {
    ...plain('gingham', 'Gingham', '#F6F2E6', '#FBFAF2'), tiles: 1,
    draw: (g, s) => {
      fill(g, s, '#F6F2E6')
      g.fillStyle = 'rgba(158,196,170,.5)'
      for (let i = 0; i < 2; i++) {
        g.fillRect((i * s) / 2, 0, s / 4, s)
        g.fillRect(0, (i * s) / 2, s, s / 4)
      }
    },
  },
  {
    ...plain('dots', 'Polka dot', '#F4D8CF', '#FDF0EA'), tiles: 1,
    draw: (g, s) => {
      fill(g, s, '#F4D8CF')
      g.fillStyle = '#FDF3EA'
      for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) {
        g.beginPath()
        g.arc(x * s, y * s, s * 0.085, 0, 7)
        g.fill()
      }
    },
  },
  {
    ...plain('scallop', 'Scallop', '#BCD3DF', '#EFF4F3'), tiles: 1,
    draw: (g, s) => {
      fill(g, s, '#BCD3DF')
      g.lineWidth = s * 0.028
      g.strokeStyle = '#E3EDEE'
      const r = s / 4
      for (let row = -1; row < 5; row++) for (let i = -1; i < 4; i++) {
        const x = i * r * 2 + (row % 2 ? r : 0)
        g.beginPath()
        g.arc(x, row * r, r * 0.98, 0, Math.PI)
        g.stroke()
      }
    },
  },
  {
    ...plain('sprig', 'Sprig', '#F5EBD8', '#FFFAF0'), tiles: 2,
    draw: (g, s) => {
      fill(g, s, '#F5EBD8')
      const leaf = (x: number, y: number, a: number, c: string) => {
        g.save()
        g.translate(x, y)
        g.rotate(a)
        g.fillStyle = c
        g.beginPath()
        g.ellipse(0, -s * 0.045, s * 0.02, s * 0.042, 0, 0, 7)
        g.fill()
        g.restore()
      }
      for (const [x, y, t] of [[0.25, 0.3, 0.2], [0.75, 0.3, -0.3], [0.5, 0.8, 0.1], [0, 0.8, -0.2], [1, 0.8, -0.2]]) {
        const [px, py] = [x * s, y * s]
        g.strokeStyle = '#A9BF9C'
        g.lineWidth = s * 0.008
        g.beginPath()
        g.moveTo(px, py + s * 0.09)
        g.quadraticCurveTo(px + t * s * 0.06, py, px, py - s * 0.05)
        g.stroke()
        leaf(px, py - s * 0.03, t, '#A9BF9C')
        leaf(px, py + s * 0.02, 1.0 + t, '#B9CBA9')
        leaf(px, py + s * 0.02, -1.0 + t, '#B9CBA9')
        g.fillStyle = '#EDB69C'
        g.beginPath()
        g.arc(px, py - s * 0.09, s * 0.017, 0, 7)
        g.fill()
      }
    },
  },
]

const planks = (base: string, seed: number): Draw => (g, s) => {
  const rand = rng(seed)
  fill(g, s, base)
  const rows = 8
  const h = s / rows
  for (let r = 0; r < rows; r++) {
    const cut = ((r * 0.37 + 0.15) % 1) * s
    for (const [x, w] of [[cut - s, s * 0.5], [cut - s * 0.5, s * 0.5], [cut, s * 0.5], [cut + s * 0.5, s * 0.5]]) {
      g.fillStyle = shade(base, (rand() - 0.5) * 0.055)
      g.fillRect(x, r * h, w, h)
      g.fillStyle = shade(base, -0.1)
      g.fillRect(x - s * 0.002, r * h, s * 0.004, h)
    }
    g.fillStyle = shade(base, -0.1)
    g.fillRect(0, r * h - s * 0.002, s, s * 0.004)
  }
}

export const FLOORS: Finish[] = [
  { ...plain('birch', 'Birch planks', '#EBD2B0', '#D9B78E'), tiles: 4, draw: planks('#EBD2B0', 7) },
  { ...plain('oak', 'Oak planks', '#D9AF83', '#BF9168'), tiles: 4, draw: planks('#D9AF83', 21) },
  { ...plain('walnut', 'Walnut planks', '#A98067', '#8B6550'), tiles: 4, draw: planks('#A98067', 33) },
  {
    ...plain('herringbone', 'Herringbone', '#E2C19A', '#C7A077'), tiles: 2,
    draw: (g, s) => {
      const rand = rng(5)
      fill(g, s, '#E2C19A')
      // Blocks of 1 by 4 units on an 8 unit repeat give a seamless herringbone.
      const u = s / 8
      const tone: Record<number, string> = {}
      for (let i = 0; i < 16; i++) tone[i] = shade('#E2C19A', (rand() - 0.5) * 0.08)
      const block = (x: number, y: number, w: number, h: number, c: string) => {
        for (const dx of [-8, 0, 8]) for (const dy of [-8, 0, 8]) {
          g.fillStyle = shade('#E2C19A', -0.1)
          g.fillRect((x + dx) * u, (y + dy) * u, w * u, h * u)
          g.fillStyle = c
          g.fillRect((x + dx) * u + s * 0.003, (y + dy) * u + s * 0.003, w * u - s * 0.006, h * u - s * 0.006)
        }
      }
      for (let i = 0; i < 8; i++) {
        block(i, i, 4, 1, tone[i])
        block(i, i + 1, 1, 4, tone[i + 8])
      }
    },
  },
  {
    ...plain('checker', 'Checker tile', '#F5EEDF', '#D9D3C0'), tiles: 2,
    draw: (g, s) => {
      fill(g, s, '#F5EEDF')
      g.fillStyle = '#BCD0BC'
      g.fillRect(0, 0, s / 2, s / 2)
      g.fillRect(s / 2, s / 2, s / 2, s / 2)
      g.strokeStyle = 'rgba(255,255,255,.75)'
      g.lineWidth = s * 0.008
      for (const p of [0, 0.5, 1]) {
        g.beginPath()
        g.moveTo(p * s, 0)
        g.lineTo(p * s, s)
        g.moveTo(0, p * s)
        g.lineTo(s, p * s)
        g.stroke()
      }
    },
  },
  {
    ...plain('terracotta', 'Terracotta tile', '#D89C7D', '#BC7F62'), tiles: 2,
    draw: (g, s) => {
      const rand = rng(11)
      fill(g, s, '#EBC9B0')
      const n = 4
      const c = s / n
      for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
        g.fillStyle = shade('#D89C7D', (rand() - 0.5) * 0.07)
        g.beginPath()
        g.roundRect(x * c + c * 0.03, y * c + c * 0.03, c * 0.94, c * 0.94, c * 0.09)
        g.fill()
      }
    },
  },
  {
    ...plain('carpet', 'Oat carpet', '#E8DAC6', '#CDBBA2'), tiles: 2,
    draw: (g, s) => carpet(g, s, '#E8DAC6', 3),
  },
  {
    ...plain('rosecarpet', 'Rose carpet', '#E3B9B0', '#C9968D'), tiles: 2,
    draw: (g, s) => carpet(g, s, '#E3B9B0', 9),
  },
]

function carpet(g: CanvasRenderingContext2D, s: number, base: string, seed: number) {
  const rand = rng(seed)
  fill(g, s, base)
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = shade(base, rand() > 0.5 ? 0.028 : -0.034)
    g.beginPath()
    g.arc(rand() * s, rand() * s, s * 0.0055, 0, 7)
    g.fill()
  }
}

export const wallById = (id: string) => WALLS.find((w) => w.id === id) ?? WALLS[0]
export const floorById = (id: string) => FLOORS.find((f) => f.id === id) ?? FLOORS[0]

export function paintFinish(f: Finish, px: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  if (f.draw) f.draw(g, px)
  else fill(g, px, f.base)
  return c
}

const swatches = new Map<string, string>()
export function swatchFor(kind: 'wall' | 'floor', f: Finish) {
  const key = kind + f.id
  let url = swatches.get(key)
  if (!url) {
    url = paintFinish(f, 192).toDataURL('image/png')
    swatches.set(key, url)
  }
  return url
}

