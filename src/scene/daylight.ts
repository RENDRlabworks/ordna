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
  /** Studio window and surroundings, as seen in reflections. */
  key: string
  fill: string
}

const day: Mood = {
  bgTop: '#D8D0C2', bgMid: '#E3DCCF', bgLow: '#ECE6DB', bloom: '#F1ECE3',
  hemiSky: '#FFFDF9', hemiGround: '#CFC4B5', hemi: 2.35, sun: '#FFF1DE', sunPower: 1.95, sunHeight: 1.35,
  shade: '#3A3027', skyTop: '#A9BCC6', skyLow: '#E8E4DA', key: '#FFFDF8', fill: '#C6C3BD',
}
const dusk: Mood = {
  bgTop: '#4E4A50', bgMid: '#8C7467', bgLow: '#B98F72', bloom: '#C9A083',
  hemiSky: '#C9B3A6', hemiGround: '#7A655A', hemi: 1.2, sun: '#FFA36B', sunPower: 1.7, sunHeight: 0.7,
  shade: '#2A201B', skyTop: '#6B6C7B', skyLow: '#E0A77E', key: '#F0B48C', fill: '#8A776C',
}
const night: Mood = {
  bgTop: '#131416', bgMid: '#1A1A1B', bgLow: '#211F1D', bloom: '#2A2724',
  hemiSky: '#7F8DA8', hemiGround: '#47433F', hemi: 0.84, sun: '#93A6CC', sunPower: 0.42, sunHeight: 1.6,
  shade: '#070707', skyTop: '#131A26', skyLow: '#2B3446', key: '#59657C', fill: '#403D3C',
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
    sunHeight: m.sunHeight, shade: c(m.shade), skyTop: c(m.skyTop), skyLow: c(m.skyLow), key: c(m.key), fill: c(m.fill),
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
