import { Color, Vector3 } from 'three'

/** One mood of the day. Colours are written as seen on screen. */
interface Mood {
  bgTop: string
  bgMid: string
  bgLow: string
  bloom: string
  hemiSky: string
  hemiGround: string
  hemi: number
  sun: string
  sunPower: number
  sunHeight: number
  shade: string
  skyTop: string
  skyLow: string
}

const day: Mood = {
  bgTop: '#FBD3BC', bgMid: '#FCE6D2', bgLow: '#FDF3E4', bloom: '#FFFAF0',
  hemiSky: '#FFFCFA', hemiGround: '#F8ECE6', hemi: 2.75, sun: '#FFEEDB', sunPower: 1.3, sunHeight: 1.5,
  shade: '#8A5A48', skyTop: '#A6CDE6', skyLow: '#FBE7D0',
}
const dusk: Mood = {
  bgTop: '#6F5C97', bgMid: '#C5859B', bgLow: '#F3B08F', bloom: '#FFC9A0',
  hemiSky: '#D9B4CC', hemiGround: '#A97F8F', hemi: 1.25, sun: '#FFA277', sunPower: 1.5, sunHeight: 0.8,
  shade: '#4E3350', skyTop: '#8D74AE', skyLow: '#FFB08A',
}
const night: Mood = {
  bgTop: '#15153A', bgMid: '#23214F', bgLow: '#393069', bloom: '#4E4288',
  hemiSky: '#7480C8', hemiGround: '#5E5296', hemi: 0.92, sun: '#8FA4F0', sunPower: 0.5, sunHeight: 1.6,
  shade: '#120E2C', skyTop: '#1B1D4C', skyLow: '#4A4289',
}

const parse = (m: Mood) => {
  const c = (hex: string) => new Color(hex)
  /** Screen-space colours skip the linear workflow, the backdrop is painted directly. */
  const raw = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
  }
  return {
    bgTop: raw(m.bgTop), bgMid: raw(m.bgMid), bgLow: raw(m.bgLow), bloom: raw(m.bloom),
    hemiSky: c(m.hemiSky), hemiGround: c(m.hemiGround), hemi: m.hemi, sun: c(m.sun), sunPower: m.sunPower,
    sunHeight: m.sunHeight, shade: c(m.shade), skyTop: c(m.skyTop), skyLow: c(m.skyLow),
  }
}
export type Light = ReturnType<typeof parse>
const [D, K, N] = [parse(day), parse(dusk), parse(night)]
const out = parse(day)

/** Blends day into dusk into night for t between 0 and 1. The result object is reused. */
export function moodAt(t: number): Light {
  const [a, b, f] = t < 0.5 ? [D, K, t * 2] : [K, N, t * 2 - 1]
  for (const k of Object.keys(out) as (keyof Light)[]) {
    const [x, y] = [a[k], b[k]]
    if (typeof x === 'number') (out[k] as number) = x + ((y as number) - x) * f
    else if (x instanceof Color) (out[k] as Color).lerpColors(x, y as Color, f)
    else (out[k] as Vector3).lerpVectors(x, y as Vector3, f)
  }
  return out
}
