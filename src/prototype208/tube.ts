// PROTOTYPE for ticket 208, throwaway. Soft tubes, of which most of the figures are made.
import { BufferAttribute, BufferGeometry, Vector3, type Color } from 'three'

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

const capRings = 5
/** A soft tube along points, thicker and thinner along the way, with round ends. */
export class Tube {
  readonly geometry = new BufferGeometry()
  private readonly positions: BufferAttribute
  private readonly colours: BufferAttribute
  private readonly around: number
  constructor(points: number, around = 20) {
    this.around = around
    const rings = points + 2 * capRings
    this.positions = new BufferAttribute(new Float32Array(rings * around * 3), 3)
    this.colours = new BufferAttribute(new Float32Array(rings * around * 3), 3)
    this.geometry.setAttribute('position', this.positions)
    this.geometry.setAttribute('color', this.colours)
    const index: number[] = []
    for (let ring = 0; ring < rings - 1; ring++)
      for (let at = 0; at < around; at++) {
        const a = ring * around + at
        const b = ring * around + ((at + 1) % around)
        index.push(a, b, a + around, b, b + around, a + around)
      }
    this.geometry.setIndex(index)
  }
  update(
    path: Vector3[],
    wide: (distance: number) => number,
    deep: (distance: number) => number,
    paint: (distance: number, out: Vector3) => Color,
    firstSide: Vector3,
  ) {
    let side = firstSide.clone()
    let ring = 0
    const put = (centre: Vector3, way: Vector3, scale: number, at: number) => {
      side = side.clone().addScaledVector(way, -side.dot(way)).normalize()
      const other = new Vector3().crossVectors(way, side)
      const out = new Vector3()
      for (let step = 0; step < this.around; step++) {
        const angle = (step / this.around) * Math.PI * 2
        const x = Math.cos(angle) * wide(at) * scale
        const y = Math.sin(angle) * deep(at) * scale
        const index = ring * this.around + step
        this.positions.setXYZ(
          index,
          centre.x + side.x * x + other.x * y,
          centre.y + side.y * x + other.y * y,
          centre.z + side.z * x + other.z * y,
        )
        out.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle))
        const colour = paint(at, out)
        this.colours.setXYZ(index, colour.r, colour.g, colour.b)
      }
      ring++
    }
    const way = (at: number) =>
      path[Math.min(path.length - 1, at + 1)]!.clone()
        .sub(path[Math.max(0, at - 1)]!)
        .normalize()
    const cap = (at: number, distance: number, end: 1 | -1) => {
      const radius = Math.min(wide(distance), deep(distance))
      for (let step = 0; step < capRings; step++) {
        const part = end < 0 ? step : capRings - 1 - step
        const angle = (part / capRings) * (Math.PI / 2)
        const centre = path[at]!.clone().addScaledVector(way(at), end * radius * Math.cos(angle))
        put(centre, way(at), Math.max(0.001, Math.sin(angle)), distance)
      }
    }
    cap(0, 0, -1)
    let distance = 0
    path.forEach((centre, at) => {
      if (at > 0) distance += centre.distanceTo(path[at - 1]!)
      put(centre, way(at), 1, distance)
    })
    cap(path.length - 1, distance, 1)
    this.positions.needsUpdate = true
    this.colours.needsUpdate = true
    this.geometry.computeVertexNormals()
    this.geometry.computeBoundingSphere()
  }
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
