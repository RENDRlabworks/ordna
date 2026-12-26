import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SplineCurve,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { STUFF, stuffOf, type StuffName } from './stuff'

export interface PartOpts {
  /** Rotation around the part's own centre, in radians. */
  rx?: number
  ry?: number
  rz?: number
  /** Edge radius. */
  r?: number
  /** Radial segments, or subdivision for boxes. */
  seg?: number
  /** Colour emitted when the item is switched on. */
  glow?: string
  /** Strength of the emitted colour. */
  power?: number
  /** 0 to 1: when in the switch-on sequence this part lights up. */
  seq?: number
  /** Paints the part with the live sky colour (window panes). */
  sky?: boolean
  /** Scale, for blobs. */
  s?: [number, number, number]
  /** Edges sharper than this many radians stay crisp, everything flatter is shaded smooth. */
  crease?: number
  /** What the part is made of, when its colour or the item's main material does not say. */
  m?: StuffName
}

/** How texture coordinates are laid over a shape. */
type Wrap =
  /** Flat onto each side, with the grain along the longest edge. */
  | 'box'
  /** Around an upright axis, flat on the ends. */
  | 'turn'
  /** The shape already has coordinates, in tiles. */
  | 'given'
  /** The shape already has coordinates that fit the whole texture once. */
  | 'whole'

const tmp = new Color()

/** Enough sides for a clean outline at the size a curve is seen, and no more. */
const round = (r: number) => (r < 0.06 ? 10 : r < 0.2 ? 18 : r < 0.7 ? 32 : 48)

/**
 * Collects simple shapes and merges them into one mesh, so each piece of
 * furniture costs a single draw call however many materials it mixes. Positions are the centre in
 * x and z and the bottom in y, unless a method says otherwise.
 */
export class Builder {
  private parts: BufferGeometry[] = []
  private main: StuffName = 'lacquer'

  /** Sets the material for parts that follow, unless their colour already implies one. */
  use(m: StuffName) {
    this.main = m
    return this
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, o: PartOpts = {}) {
    const small = Math.min(w, h, d)
    const r = Math.min(o.r ?? 0.018, small / 2 - 0.001)
    const g = r > 0.008 ? new RoundedBoxGeometry(w, h, d, o.seg ?? (r > 0.05 ? 3 : 1), r) : new BoxGeometry(w, h, d)
    return this.add(g, x, y + h / 2, z, color, o, 'box', true)
  }

  /** Tapered cylinder with softened rims. */
  cyl(rTop: number, rBottom: number, h: number, x: number, y: number, z: number, color: string, o: PartOpts = {}) {
    const b = Math.min(o.r ?? 0.012, h / 2 - 0.001, Math.max(rTop, rBottom) * 0.6)
    const bt = Math.min(b, rTop * 0.7)
    const bb = Math.min(b, rBottom * 0.7)
    const pts = [
      new Vector2(0.0001, -h / 2),
      new Vector2(rBottom - bb, -h / 2),
      new Vector2(rBottom - bb * 0.3, -h / 2 + bb * 0.3),
      new Vector2(rBottom, -h / 2 + bb),
      new Vector2(rTop, h / 2 - bt),
      new Vector2(rTop - bt * 0.3, h / 2 - bt * 0.3),
      new Vector2(rTop - bt, h / 2),
      new Vector2(0.0001, h / 2),
    ]
    return this.add(new LatheGeometry(pts, o.seg ?? round(Math.max(rTop, rBottom))), x, y + h / 2, z, color, o, 'turn')
  }

  /** Any turned profile, given as [radius, height] pairs from bottom to top. */
  lathe(profile: [number, number][], x: number, y: number, z: number, color: string, o: PartOpts = {}) {
    const pts = profile.map(([r, h]) => new Vector2(Math.max(r, 0.0001), h))
    return this.add(new LatheGeometry(pts, o.seg ?? 28), x, y, z, color, o, 'turn')
  }

  /** A thrown pot: like lathe, but the outline curves smoothly through the points after the foot. */
  pot(profile: [number, number][], x: number, y: number, z: number, color: string, o: PartOpts = {}) {
    const [foot, ...rest] = profile.map(([r, h]) => new Vector2(r, h))
    const curve = new SplineCurve(rest).getPoints(rest.length * 4)
    const pts = [new Vector2(0.0001, foot.y), foot, ...curve, new Vector2(0.0001, rest[rest.length - 1].y - 0.03)]
    return this.add(new LatheGeometry(pts, o.seg ?? 32), x, y, z, color, { crease: 0.9, ...o }, 'turn')
  }

  /** Smooth blob, positioned by its centre. */
  ball(r: number, x: number, y: number, z: number, color: string, o: PartOpts = {}) {
    return this.add(new IcosahedronGeometry(r, o.seg ?? (r < 0.07 ? 1 : r < 0.16 ? 2 : 4)), x, y, z, color, { crease: 0.9, ...o })
  }

  ring(radius: number, tube: number, x: number, y: number, z: number, color: string, o: PartOpts = {}) {
    return this.add(new TorusGeometry(radius, tube, 6, o.seg ?? round(radius)), x, y, z, color, { crease: 1.2, ...o })
  }

  /** Bent rod through points, for stems, arms and wires. */
  rod(points: [number, number, number][], radius: number, color: string, o: PartOpts = {}) {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
    const g = new TubeGeometry(curve, o.seg ?? points.length * 5, radius, 8, false)
    const uv = g.attributes.uv
    const len = curve.getLength()
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * radius * 6)
    return this.add(g, 0, 0, 0, color, { crease: 0.9, ...o }, 'given')
  }

  /** Straight rod between two points. */
  bar(a: [number, number, number], b: [number, number, number], radius: number, color: string, o: PartOpts = {}) {
    const from = new Vector3(...a)
    const to = new Vector3(...b)
    const dir = to.clone().sub(from)
    const len = dir.length()
    const g = new LatheGeometry(
      [new Vector2(0.0001, -len / 2), new Vector2(radius, -len / 2), new Vector2(radius, len / 2), new Vector2(0.0001, len / 2)],
      o.seg ?? 12,
    )
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize())
    const mid = from.add(to).multiplyScalar(0.5)
    return this.add(g, mid.x, mid.y, mid.z, color, o, 'turn', false, turn)
  }

  /** Folded leaf that starts at the given point and arches outward. */
  leaf(len: number, wide: number, x: number, y: number, z: number, yaw: number, lift: number, color: string, droop = 0.5) {
    const rows = 5
    const pos: number[] = []
    const at = (i: number, side: number): [number, number, number] => {
      const t = i / rows
      const w = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) * wide * 0.5
      const a = lift - droop * t
      return [side * w, Math.sin(a) * len * t + Math.abs(side) * w * 0.35, Math.cos(a) * len * t]
    }
    const uv: number[] = []
    const quad = (a: number[], b: number[], c: number[], d: number[]) => {
      for (const p of [a, b, c, a, c, d]) {
        pos.push(...p)
        uv.push(Math.min(1, Math.hypot(p[1], p[2]) / len), 0.5 + p[0] / wide)
      }
    }
    for (let i = 0; i < rows; i++) {
      const [c0, c1, l0, l1, r0, r1] = [at(i, 0), at(i + 1, 0), at(i, -1), at(i + 1, -1), at(i, 1), at(i + 1, 1)]
      quad(c0, r0, r1, c1)
      quad(l0, c0, c1, l1)
      const u = (p: number[]) => [p[0], p[1] - 0.025, p[2]]
      quad(u(c1), u(r1), u(r0), u(c0))
      quad(u(l1), u(c1), u(c0), u(l0))
    }
    return this.mesh(pos, uv, x, y, z, color, { ry: yaw })
  }

  /** A single small leaf: one folded diamond, visible from both sides. */
  blade(len: number, wide: number, x: number, y: number, z: number, yaw: number, lift: number, color: string) {
    const [t, k, f] = [[0, 0, len], len * 0.42, wide * 0.18]
    const [l, r] = [[-wide / 2, f, k], [wide / 2, f, k]]
    const o = [0, 0, 0]
    const down = (p: number[]) => [p[0], p[1] - 0.006, p[2]]
    const top = [o, l, t, o, t, r]
    const under = [o, t, l, o, r, t].map(down)
    const points = [...top, ...under]
    const uv = points.flatMap((p) => [p[2] / len, 0.5 + p[0] / wide])
    return this.mesh(points.flat(), uv, x, y, z, color, { ry: yaw, rx: -lift })
  }

  private mesh(pos: number[], uv: number[], x: number, y: number, z: number, color: string, o: PartOpts) {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    return this.add(g, x, y, z, color, { m: 'leaf', ...o }, 'whole')
  }

  /** `exact` keeps the shape's own normals, which rounded boxes already get right. */
  private add(src: BufferGeometry, x: number, y: number, z: number, color: string, o: PartOpts, wrap: Wrap = 'box', exact = false, turn?: Quaternion) {
    let g = src.index ? src.toNonIndexed() : src
    const made = STUFF[o.m ?? stuffOf(color) ?? this.main]
    const nth = this.parts.length
    lay(g, wrap, made.scale, nth)
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'uv' && !(exact && name === 'normal')) g.deleteAttribute(name)
    g.clearGroups()
    const m = new Matrix4().compose(
      new Vector3(x, y, z),
      turn ?? new Quaternion().setFromEuler(new Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')),
      new Vector3(...(o.s ?? [1, 1, 1])),
    )
    g.applyMatrix4(m)
    if (!exact) g = toCreasedNormals(g, o.crease ?? 0.62)
    const n = g.attributes.position.count

    // No two boards are quite the same colour.
    const board = made.layer === STUFF.wood.layer ? 0.94 + 0.12 * ((nth * 0.618) % 1) : 1
    const base = tmp.set(color).multiplyScalar(board).toArray() as number[]
    const glow = o.glow ? (tmp.set(o.glow).multiplyScalar(o.power ?? 1).toArray() as number[]) : [0, 0, 0]
    const surf = [made.layer, made.rough * 255, made.metal * 255, made.relief * 255].map(Math.round)
    const cols = new Float32Array(n * 3)
    const glows = new Float32Array(n * 3)
    const fx = new Float32Array(n * 2)
    const surfs = new Uint8Array(n * 4)
    for (let i = 0; i < n; i++) {
      cols.set(base, i * 3)
      glows.set(glow, i * 3)
      surfs.set(surf, i * 4)
      fx[i * 2] = o.seq ?? 0
      fx[i * 2 + 1] = o.sky ? 1 : 0
    }
    g.setAttribute('color', new BufferAttribute(cols, 3))
    g.setAttribute('aGlow', new BufferAttribute(glows, 3))
    g.setAttribute('aFx', new BufferAttribute(fx, 2))
    g.setAttribute('aSurf', new BufferAttribute(surfs, 4, true))
    g.setAttribute('aHull', new BufferAttribute(hullNormals(g), 3))
    this.parts.push(g)
    return this
  }

  build(): BufferGeometry {
    const g = mergeGeometries(this.parts)
    this.parts.forEach((p) => p.dispose())
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
}

/**
 * Lays texture coordinates over a part in its own space, before it is turned
 * into place, so wood grain always runs along a board or a leg.
 */
function lay(g: BufferGeometry, wrap: Wrap, scale: number, nth: number) {
  const p = g.attributes.position
  const given = g.attributes.uv
  if (wrap === 'whole') return
  // Every part starts somewhere else on the texture, so neighbours never match.
  const [du, dv] = [(nth * 0.618) % 1, (nth * 0.377) % 1]
  const uv = new Float32Array(p.count * 2)
  const put = (i: number, u: number, v: number) => uv.set([u * scale + du, v * scale + dv], i * 2)

  g.computeBoundingBox()
  const size = g.boundingBox!.getSize(new Vector3()).toArray()
  const longest = size.indexOf(Math.max(...size))
  const radius = Math.max(size[0], size[2]) / 2
  // A whole number of repeats around the girth leaves no seam.
  const around = Math.max(1, Math.round(Math.PI * 2 * radius * scale)) / scale
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]

  for (let i = 0; i < p.count; i += 3) {
    if (wrap === 'given') {
      for (let k = i; k < i + 3; k++) put(k, given.getX(k), given.getY(k))
      continue
    }
    const at = [a, b, c].map((v, k) => v.fromBufferAttribute(p, i + k).clone())
    const facing = at[1].clone().sub(at[0]).cross(at[2].clone().sub(at[0])).normalize().toArray().map(Math.abs)
    if (wrap === 'turn' && facing[1] < 0.75) {
      const turns = at.map((v) => Math.atan2(v.x, v.z) / (Math.PI * 2))
      // On the axis there is no angle, so borrow a neighbour's.
      const live = turns.filter((_, k) => Math.hypot(at[k].x, at[k].z) > 0.001)
      at.forEach((v, k) => {
        let t = Math.hypot(v.x, v.z) > 0.001 ? turns[k] : live[0]
        if (t - live[0] > 0.5) t -= 1
        if (live[0] - t > 0.5) t += 1
        put(i + k, v.y, t * around)
      })
      continue
    }
    const side = facing.indexOf(Math.max(...facing))
    const rest = [0, 1, 2].filter((k) => k !== side)
    if (rest[1] === longest || (rest[0] !== longest && size[rest[1]] > size[rest[0]])) rest.reverse()
    at.forEach((v, k) => {
      const q = v.toArray()
      put(i + k, q[rest[0]], q[rest[1]])
    })
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2))
}

/** Averaged normals per welded corner, so the selection outline has no gaps at hard edges. */
function hullNormals(g: BufferGeometry) {
  const p = g.attributes.position
  const nrm = g.attributes.normal
  const sums = new Map<string, Vector3>()
  const keys: string[] = []
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`
    keys.push(k)
    const s = sums.get(k) ?? new Vector3()
    s.x += nrm.getX(i)
    s.y += nrm.getY(i)
    s.z += nrm.getZ(i)
    sums.set(k, s)
  }
  sums.forEach((s) => s.normalize())
  const out = new Float32Array(p.count * 3)
  keys.forEach((k, i) => sums.get(k)!.toArray(out, i * 3))
  return out
}
