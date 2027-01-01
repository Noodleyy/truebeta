// PROTOTYPE for ticket 208, throwaway. Two small helpers for round shapes.
import type { Vector3 } from 'three'

/** Straight between stops of [distance, value]. */
export function along(stops: readonly (readonly [number, number])[], at: number) {
  const next = stops.findIndex(([from]) => from >= at)
  if (next === 0) return stops[0]![1]
  if (next < 0) return stops.at(-1)![1]
  const [x1, y1] = stops[next - 1]!
  const [x2, y2] = stops[next]!
  const t = (at - x1) / (x2 - x1)
  return y1 + (y2 - y1) * t * t * (3 - 2 * t)
}

/** From `a` by way of a softly bent `b` to `c`. */
export function bent(a: Vector3, b: Vector3, c: Vector3, soft: number, points: number) {
  const before = b.clone().lerp(a, soft / a.distanceTo(b))
  const after = b.clone().lerp(c, soft / b.distanceTo(c))
  const third = Math.floor(points / 3)
  const rest = points - 2 * third
  return [
    ...Array.from({ length: third }, (_, at) => a.clone().lerp(before, at / third)),
    ...Array.from({ length: rest }, (_, at) => {
      const t = at / (rest - 1)
      return before.clone().lerp(b, t).lerp(b.clone().lerp(after, t), t)
    }),
    ...Array.from({ length: third }, (_, at) => after.clone().lerp(c, (at + 1) / third)),
  ]
}
