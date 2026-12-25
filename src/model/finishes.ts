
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

/** Lightens or darkens a hex colour by a share of the full range. */
function tone(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.max(0, Math.min(255, Math.round(c + amount * 255))))
  return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('')
}

/** Walls get skirting and cut edges in a slightly deeper tone of their own colour. */
const paint = (id: string, name: string, base: string): Finish => ({ id, name, base, trim: tone(base, -0.055) })
const floor = (id: string, name: string, base: string): Finish => ({ id, name, base, trim: tone(base, -0.13) })

/** Runs a drawing step at every wrapped position, so soft shapes tile without a seam. */
const wrapped = (g: CanvasRenderingContext2D, s: number, x: number, y: number, reach: number, draw: () => void) => {
  for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
    if (x + dx + reach < 0 || x + dx - reach > s || y + dy + reach < 0 || y + dy - reach > s) continue
    g.save()
    g.translate(x + dx, y + dy)
    draw()
    g.restore()
  }
}

/** Cloudy brushwork, for limewash and poured floors. */
const cloudy = (base: string, seed: number, strength: number, count = 420): Draw => (g, s) => {
  const rand = rng(seed)
  fill(g, s, base)
  for (let i = 0; i < count; i++) {
    const [x, y, a, r] = [rand() * s, rand() * s, rand() * Math.PI, s * (0.05 + rand() * 0.13)]
    const c = tone(base, (rand() - 0.5) * strength)
    wrapped(g, s, x, y, r, () => {
      g.rotate(a)
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, r)
      grad.addColorStop(0, c + '55')
      grad.addColorStop(1, c + '00')
      g.fillStyle = grad
      g.scale(1, 0.45)
      g.beginPath()
      g.arc(0, 0, r, 0, 7)
      g.fill()
    })
  }
}

export const WALLS: Finish[] = [
  paint('cream', 'Chalk', '#E9E3D7'),
  { ...paint('dots', 'Limewash', '#D8CDBC'), tiles: 5, draw: cloudy('#D8CDBC', 5, 0.11) },
  paint('blush', 'Plaster', '#CFAF9B'),
  paint('lilac', 'Mushroom', '#B5A99B'),
  paint('sage', 'Lichen', '#A3A68F'),
  paint('sky', 'Slate', '#83919A'),
  paint('clay', 'Rust', '#A2644A'),
  paint('forest', 'Forest', '#485A4E'),
  paint('ink', 'Ink', '#3A4759'),
  {
    ...paint('stripes', 'Pinstripe', '#E4DCCD'), tiles: 1,
    draw: (g, s) => {
      fill(g, s, '#E4DCCD')
      g.fillStyle = '#8D8478'
      for (let i = 0; i < 4; i++) g.fillRect(((i + 0.5) * s) / 4, 0, s * 0.01, s)
    },
  },
  {
    ...paint('sprig', 'Grasscloth', '#BFB08F'), tiles: 2,
    draw: (g, s) => {
      const rand = rng(17)
      fill(g, s, '#BFB08F')
      const rows = 120
      for (let i = 0; i < rows; i++) {
        let x = -rand() * s * 0.4
        while (x < s) {
          const w = s * (0.1 + rand() * 0.4)
          g.fillStyle = tone('#BFB08F', (rand() - 0.5) * 0.14)
          g.fillRect(x, (i * s) / rows, w, s / rows + 0.5)
          x += w
        }
      }
    },
  },
  {
    ...paint('scallop', 'Oak slats', '#B8926A'), tiles: 2,
    draw: (g, s) => {
      const rand = rng(29)
      const n = 16
      const w = s / n
      fill(g, s, '#4A3728')
      for (let i = 0; i < n; i++) {
        g.fillStyle = tone('#BD9669', (rand() - 0.5) * 0.06)
        g.fillRect(i * w, 0, w * 0.76, s)
        g.fillStyle = 'rgba(255,240,215,.16)'
        g.fillRect(i * w, 0, w * 0.1, s)
      }
    },
  },
  {
    ...paint('gingham', 'Zellige tile', '#D9D5C8'), tiles: 2,
    draw: (g, s) => {
      const rand = rng(41)
      fill(g, s, '#C2BDB0')
      const n = 8
      const c = s / n
      for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
        const k = rand()
        const [px, py] = [x * c + c * 0.018, y * c + c * 0.018]
        const d = c * 0.964
        const grad = g.createLinearGradient(px, py, px + d, py + d)
        const base = tone('#DCD8CB', (k - 0.55) * 0.075)
        grad.addColorStop(0, tone(base, 0.022))
        grad.addColorStop(1, tone(base, -0.022))
        g.fillStyle = grad
        g.fillRect(px, py, d, d)
      }
    },
  },
]

const planks = (base: string, seed: number): Draw => (g, s) => {
  const rand = rng(seed)
  fill(g, s, base)
  const rows = 12
  const h = s / rows
  for (let r = 0; r < rows; r++) {
    const cut = rand() * s
    const len = [0.62, 0.38]
    let x = cut
    for (const part of len) {
      const w = part * s
      const c = tone(base, (rand() - 0.5) * 0.075)
      for (const dx of [-s, 0]) {
        g.fillStyle = c
        g.fillRect(x + dx, r * h, w, h)
      }
      // A few long grain lines per board.
      for (let k = 0; k < 4; k++) {
        const gy = r * h + h * (0.12 + rand() * 0.76)
        g.fillStyle = tone(c, -0.03)
        for (const dx of [-s, 0]) g.fillRect(x + dx + w * rand() * 0.3, gy, w * (0.3 + rand() * 0.35), Math.max(1, s * 0.0012))
      }
      g.fillStyle = tone(base, -0.17)
      for (const dx of [-s, 0]) g.fillRect(x + dx, r * h, s * 0.0024, h)
      x += w
    }
    g.fillStyle = tone(base, -0.17)
    g.fillRect(0, r * h, s, s * 0.002)
  }
}

const HERRING = '#BE996D'

export const FLOORS: Finish[] = [
  { ...floor('birch', 'Pale oak', '#D5BF9F'), tiles: 4, draw: planks('#D5BF9F', 7) },
  { ...floor('oak', 'Natural oak', '#BE9A6E'), tiles: 4, draw: planks('#BE9A6E', 21) },
  { ...floor('walnut', 'Smoked oak', '#77563F'), tiles: 4, draw: planks('#77563F', 33) },
  {
    ...floor('herringbone', 'Herringbone', HERRING), tiles: 2,
    draw: (g, s) => {
      const rand = rng(5)
      fill(g, s, HERRING)
      // Blocks of 1 by 4 units on an 8 unit repeat give a seamless herringbone.
      const u = s / 8
      const tones = Array.from({ length: 16 }, () => tone(HERRING, (rand() - 0.5) * 0.1))
      const block = (x: number, y: number, w: number, h: number, c: string) => {
        for (const dx of [-8, 0, 8]) for (const dy of [-8, 0, 8]) {
          g.fillStyle = tone(HERRING, -0.16)
          g.fillRect((x + dx) * u, (y + dy) * u, w * u, h * u)
          g.fillStyle = c
          g.fillRect((x + dx) * u + s * 0.002, (y + dy) * u + s * 0.002, w * u - s * 0.004, h * u - s * 0.004)
        }
      }
      for (let i = 0; i < 8; i++) {
        block(i, i, 4, 1, tones[i])
        block(i, i + 1, 1, 4, tones[i + 8])
      }
    },
  },
  {
    ...floor('checker', 'Marble check', '#DAD6CC'), tiles: 2,
    draw: (g, s) => {
      const rand = rng(63)
      const h = s / 2
      for (const [x, y, dark] of [[0, 0, 1], [1, 1, 1], [1, 0, 0], [0, 1, 0]]) {
        g.save()
        g.beginPath()
        g.rect(x * h, y * h, h, h)
        g.clip()
        g.fillStyle = dark ? '#6A6963' : '#DCD7CC'
        g.fillRect(x * h, y * h, h, h)
        g.strokeStyle = dark ? 'rgba(222,218,208,.16)' : 'rgba(110,106,98,.2)'
        for (let i = 0; i < 5; i++) {
          g.lineWidth = s * (0.001 + rand() * 0.004)
          g.beginPath()
          const [ax, ay] = [(x + rand()) * h, y * h]
          g.moveTo(ax, ay)
          g.bezierCurveTo(ax + (rand() - 0.5) * h, ay + h * 0.35, ax + (rand() - 0.5) * h, ay + h * 0.65, ax + (rand() - 0.5) * h, ay + h)
          g.stroke()
        }
        g.restore()
      }
      g.fillStyle = 'rgba(60,56,50,.35)'
      for (const p of [0, h]) {
        g.fillRect(p, 0, s * 0.002, s)
        g.fillRect(0, p, s, s * 0.002)
      }
    },
  },
  {
    ...floor('terracotta', 'Terracotta', '#A96F52'), tiles: 2,
    draw: (g, s) => {
      const rand = rng(11)
      fill(g, s, '#8E7A69')
      const c = s / 4
      for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
        g.fillStyle = tone('#AC7154', (rand() - 0.5) * 0.09)
        g.fillRect(x * c + c * 0.016, y * c + c * 0.016, c * 0.968, c * 0.968)
      }
    },
  },
  {
    ...floor('concrete', 'Concrete', '#A9A49B'), tiles: 4,
    draw: (g, s) => {
      cloudy('#A9A49B', 23, 0.13, 300)(g, s)
      g.fillStyle = 'rgba(70,66,60,.4)'
      g.fillRect(0, 0, s, s * 0.0024)
      g.fillRect(0, 0, s * 0.0024, s)
    },
  },
  { ...floor('carpet', 'Sand wool', '#CBBDA6'), tiles: 2, draw: (g, s) => wool(g, s, '#CBBDA6', 3) },
  { ...floor('rosecarpet', 'Charcoal wool', '#5E5A55'), tiles: 2, draw: (g, s) => wool(g, s, '#5E5A55', 9) },
]

function wool(g: CanvasRenderingContext2D, s: number, base: string, seed: number) {
  const rand = rng(seed)
  fill(g, s, base)
  const n = 110
  const c = s / n
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
    g.fillStyle = tone(base, (rand() - 0.5) * 0.085)
    g.fillRect(x * c, y * c, c * 0.9, c * 0.9)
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
    url = paintFinish(f, 256).toDataURL('image/png')
    swatches.set(key, url)
  }
  return url
}

