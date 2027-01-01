/* eslint-disable */
// PROTOTYPE for ticket 194, throwaway. Reads the photo under a line and picks the colour that stands out most.
import { useRef } from 'react'
import { WIDTH, type FloorMode, type Point, type Points } from './geometry.ts'
import { usePalette } from '../data/appearance.ts'
import { useOptions } from './options.ts'

export interface Ink {
  core: string
  edge: string
}
type Lab = [number, number, number]
/** A tiny copy of the photo, in OKLab: how colours look, not how screens store them. */
export interface Pixels {
  width: number
  height: number
  labs: Lab[]
}

function toLab(red: number, green: number, blue: number): Lab {
  const [r, g, b] = [red, green, blue].map((value) => {
    const v = value / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as Lab
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
interface Choice extends Ink {
  lab: Lab
  hue: string
}
const white: Ink = { core: '#ffffff', edge: '#000000' }

/** The colours of the chosen Palette: of each the bright one, as in dark mode, and the deep one, as in light mode. */
const known = new Map<string, { body: Choice[]; floor: Choice[] }>()
function appColours(palette: string) {
  const before = known.get(palette)
  if (before) return before
  // The page gets its Palette only after this render. The mode goes back before anything is painted:
  // the build replaces `light-dark()`, so `color-scheme` on the probe alone does not switch it.
  const page = document.documentElement.dataset
  const mode = page.mode
  page.palette = palette
  const probe = document.createElement('span')
  document.body.append(probe)
  const read = (token: string, scheme: 'light' | 'dark') => {
    page.mode = scheme
    probe.style.color = `var(--color-${token})`
    return getComputedStyle(probe).color
  }
  const choice = (hue: string, core: string, edge: string): Choice => {
    const [r, g, b] = core.match(/[\d.]+/g)!.map(Number) as Lab
    return { hue, core, edge, lab: toLab(r, g, b) }
  }
  const plum = read('text', 'light')
  const paper = read('surface', 'light')
  const found = {
    body: ['trio-1', 'trio-2', 'trio-3'].flatMap((hue) => [
      choice(hue, read(`${hue}-fill`, 'dark'), plum),
      choice(hue, read(`${hue}-line`, 'light'), paper),
    ]),
    floor: [choice('quiet', paper, plum), choice('quiet', plum, paper)],
  }
  probe.remove()
  if (mode) page.mode = mode
  else delete page.mode
  known.set(palette, found)
  return found
}

export function readPixels(source: ImageBitmap | HTMLCanvasElement): Pixels {
  const width = 160
  const height = Math.round((width * source.height) / source.width)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(source, 0, 0, width, height)
  const { data } = context.getImageData(0, 0, width, height)
  const labs: Lab[] = []
  for (let at = 0; at < data.length; at += 4)
    labs.push(toLab(data[at]!, data[at + 1]!, data[at + 2]!))
  return { width, height, labs }
}

const difference = (a: Lab, b: Lab) =>
  // Lightness counts most, so that it does not hang on seeing hues.
  Math.hypot(1.6 * (a[0] - b[0]), 1.2 * (a[1] - b[1]), 1.2 * (a[2] - b[2]))

/** The colours under a strip from one point to the other. */
function under(pixels: Pixels, from: Point, to: Point) {
  const found: Lab[] = []
  const scale = pixels.width / WIDTH
  for (let n = 0; n <= 60; n++)
    for (const [dx, dy] of [
      [0, 0],
      [-8, 0],
      [8, 0],
      [0, -8],
      [0, 8],
    ] as const) {
      const x = Math.floor((from.x + ((to.x - from.x) * n) / 60 + dx) * scale)
      const y = Math.floor((from.y + ((to.y - from.y) * n) / 60 + dy) * scale)
      const lab = x >= 0 && x < pixels.width ? pixels.labs[y * pixels.width + x] : undefined
      if (lab) found.push(lab)
    }
  return found
}

/** How well it stands out where it stands out least, leaving out the worst tenth. */
function score(lab: Lab, colours: Lab[]) {
  const all = colours.map((each) => difference(lab, each)).sort((a, b) => a - b)
  return all[Math.floor(all.length / 10)] ?? 0
}

function pick(choices: Choice[], colours: Lab[], now: Ink | undefined): Ink {
  const scored = choices
    .map((each) => ({ each, value: score(each.lab, colours) }))
    .sort((a, b) => b.value - a.value)
  const best = scored[0]!
  const current = scored.find(({ each }) => each.core === now?.core)
  if (!current) return best.each
  // It stays until another is clearly better, or it would flicker during a drag. Another hue has to be better still.
  const lead = best.each.hue === current.each.hue ? 1.25 : 1.6
  return current.value * lead > best.value ? current.each : best.each
}

export interface Inks {
  body: Ink
  floor: Ink
}
export function useInks(pixels: Pixels, points: Points, floor: FloorMode, slant: number): Inks {
  'use no memo'
  const { ink } = useOptions()
  const palette = usePalette()
  const last = useRef<Inks>(undefined)
  if (ink === 'white') return { body: white, floor: white }
  const { hip, shoulder, floorLeft, floorRight } = points
  const only = hip ?? shoulder
  const body =
    hip && shoulder
      ? under(pixels, hip, shoulder)
      : only
        ? under(pixels, { x: only.x - 60, y: only.y }, { x: only.x + 60, y: only.y })
        : pixels.labs.filter((_, index) => index % 7 === 0)
  const rise = Math.tan((slant * Math.PI) / 180)
  const across = hip
    ? under(
        pixels,
        { x: 0, y: hip.y - hip.x * rise },
        { x: WIDTH, y: hip.y + (WIDTH - hip.x) * rise },
      )
    : []
  const placed = floor === 'line' && floorLeft && floorRight
  const ground = [...across, ...(placed ? under(pixels, floorLeft, floorRight) : [])]
  const app = appColours(palette)
  last.current = {
    body: pick(app.body, body, last.current?.body),
    floor: pick(app.floor, ground.length ? ground : body, last.current?.floor),
  }
  return last.current
}
