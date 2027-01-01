// PROTOTYPE for ticket 208, throwaway. A body of glass with its muscles inside.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  FrontSide,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Group,
} from 'three'
import type { Body, V } from './figure.ts'
import { musclesOf, rows, type Muscle } from './muscles.ts'
import type { Kind, Zone } from './stretches.ts'
import { along, bent } from './tube.ts'

export interface Palette {
  text: Color
  edge: Color
  card: Color
  fill: Color
  stretches: Color
  works: Color
  dark: boolean
}
/** What a stretch is about, and how much at this moment, from 0 to 1. */
export type Levels = Partial<Record<Zone, { kind: Kind; level: number }>>

const X = new Vector3(1, 0, 0)
const vector = (each: V) => new Vector3(...each)
export const plus = (from: Vector3, ...parts: [Vector3, number][]) =>
  parts.reduce((sum, [way, by]) => sum.addScaledVector(way, by), from.clone())

/** The joints as vectors, with what is front, back and inside. */
function anatomy(body: Body) {
  const spine = body.spine.map(vector)
  const frame = (from: number) => {
    const up = spine[from + 1]!.clone().sub(spine[from]!).normalize()
    return { up, front: new Vector3().crossVectors(X, up) }
  }
  const legs = body.legs.map((leg) => {
    const hip = vector(leg.hip)
    const knee = vector(leg.knee)
    const ankle = vector(leg.ankle)
    const toes = vector(leg.toes)
    const kneecap = vector(leg.kneecap)
    const way = knee.clone().sub(hip).normalize()
    const calf = ankle.clone().sub(knee).normalize()
    const inside = new Vector3().crossVectors(way, kneecap).multiplyScalar(leg.side)
    const shinFront = new Vector3().crossVectors(inside, calf).multiplyScalar(leg.side)
    const top = knee.clone().sub(ankle)
    top.addScaledVector(toes, -top.dot(toes)).normalize()
    return { side: leg.side, hip, knee, ankle, toes, kneecap, way, calf, inside, shinFront, top }
  })
  const arms = body.arms.map((arm, at) => ({
    side: at ? 1 : -1,
    shoulder: vector(arm.shoulder),
    elbow: vector(arm.elbow),
    hand: vector(arm.hand),
  }))
  return { spine, pelvis: frame(0), chest: frame(2), head: frame(4), legs, arms }
}
export type Anatomy = ReturnType<typeof anatomy>

/** A smooth curve through the points, evenly cut. */
export function through(points: Vector3[], count: number) {
  const at = (t: number) => {
    const place = t * (points.length - 1)
    const from = Math.min(points.length - 2, Math.floor(place))
    const [a, b, c, d] = [from - 1, from, from + 1, from + 2].map(
      (each) => points[Math.max(0, Math.min(points.length - 1, each))]!,
    ) as [Vector3, Vector3, Vector3, Vector3]
    const u = place - from
    const part = (p: number, q: number, r: number, s: number) =>
      0.5 *
      (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - s) * u * u + (3 * q - p - 3 * r + s) * u ** 3)
    return new Vector3(part(a.x, b.x, c.x, d.x), part(a.y, b.y, c.y, d.y), part(a.z, b.z, c.z, d.z))
  }
  return Array.from({ length: count }, (_, each) => at(each / (count - 1)))
}

/** A round part of the body: a line with a thickness at each point. `wide` stretches it sideways. */
interface Part {
  points: Vector3[]
  radii: number[]
  wide?: number[]
}
type Stops = readonly (readonly [number, number])[]
const torsoDeep: Stops = [
  [0, 0.07],
  [0.07, 0.096],
  [0.2, 0.082],
  [0.36, 0.1],
  [0.46, 0.09],
  [0.56, 0.05],
]
const torsoWide: Stops = [
  [0, 1.45],
  [0.07, 1.45],
  [0.2, 1.38],
  [0.36, 1.38],
  [0.46, 1.5],
  [0.56, 1.5],
]
const legRound: Stops = [
  [0, 0.08],
  [0.1, 0.081],
  [0.26, 0.068],
  [0.39, 0.052],
  [0.45, 0.048],
  [0.55, 0.049],
  [0.7, 0.036],
  [0.84, 0.031],
]
const armRound: Stops = [
  [0, 0.05],
  [0.06, 0.055],
  [0.16, 0.043],
  [0.27, 0.034],
  [0.33, 0.037],
  [0.5, 0.025],
  [0.55, 0.024],
]

function measured(points: Vector3[], round: Stops, wide?: Stops): Part {
  let distance = 0
  const places = points.map((each, at) => (distance += at ? each.distanceTo(points[at - 1]!) : 0))
  const part: Part = { points, radii: places.map((each) => along(round, each)) }
  if (wide) part.wide = places.map((each) => along(wide, each))
  return part
}
function partsOf({ spine, pelvis, chest, head, legs, arms }: Anatomy): Part[] {
  const skull = spine[5]!
  const neck = spine[4]!
  return [
    measured(
      through([plus(spine[0]!, [pelvis.up, -0.05]), ...spine.slice(0, 4)], 9),
      torsoDeep,
      torsoWide,
    ),
    {
      points: [
        plus(spine[3]!, [chest.up, -0.02], [chest.front, -0.008]),
        plus(neck, [chest.front, -0.006]),
        plus(skull, [head.up, -0.045], [head.front, -0.014]),
      ],
      radii: [0.056, 0.047, 0.046],
    },
    {
      points: [
        plus(skull, [head.up, 0.028], [head.front, -0.022]),
        plus(skull, [head.up, 0.014], [head.front, 0.014]),
        plus(skull, [head.up, -0.064], [head.front, 0.038]),
      ],
      radii: [0.084, 0.082, 0.042],
      wide: [0.9, 0.9, 1],
    },
    ...legs.flatMap(
      ({ side, hip, knee, ankle, toes, kneecap, way, calf, inside, shinFront, top }) => [
        measured(bent(hip, knee, ankle, 0.04, 9), legRound),
        // Seat, inside of the thigh, and calf.
        {
          points: [
            plus(spine[0]!, [X, side * 0.07], [pelvis.front, -0.04], [pelvis.up, 0.01]),
            plus(hip, [way, 0.07], [kneecap, -0.02]),
          ],
          radii: [0.07, 0.066],
        },
        {
          points: [
            plus(spine[0]!, [X, side * 0.04], [pelvis.up, -0.03], [pelvis.front, 0.005]),
            plus(hip, [way, 0.2], [inside, 0.018]),
          ],
          radii: [0.05, 0.048],
        },
        {
          points: [
            plus(knee, [calf, 0.06], [shinFront, -0.02]),
            plus(knee, [calf, 0.25], [shinFront, -0.008]),
          ],
          radii: [0.035, 0.026],
        },
        {
          points: [
            plus(ankle, [toes, -0.03], [top, -0.018]),
            plus(ankle, [toes, 0.1], [top, -0.022]),
            plus(ankle, [toes, 0.155], [top, -0.027]),
          ],
          radii: [0.03, 0.026, 0.02],
        },
      ],
    ),
    ...arms.flatMap(({ side, shoulder, elbow, hand }) => {
      const out = hand.clone().sub(elbow).normalize()
      return [
        measured(bent(shoulder, elbow, hand, 0.045, 9), armRound),
        { points: [plus(hand, [out, -0.02]), plus(hand, [out, 0.05])], radii: [0.027, 0.024] },
        // From the neck down to the shoulder, the chest, and the back of the armpit.
        {
          points: [
            plus(spine[3]!, [chest.up, 0.045], [X, side * 0.015], [chest.front, -0.012]),
            plus(spine[3]!, [chest.up, 0.006], [X, side * 0.09], [chest.front, -0.01]),
            plus(shoulder, [X, side * -0.016], [chest.up, -0.008]),
          ],
          radii: [0.044, 0.038, 0.042],
        },
        {
          points: [
            plus(spine[2]!, [chest.up, 0.07], [X, side * 0.075], [chest.front, 0.022]),
            plus(shoulder, [X, side * -0.02], [chest.up, -0.02]),
          ],
          radii: [0.068, 0.042],
        },
        {
          points: [
            plus(spine[2]!, [chest.up, 0.03], [X, side * 0.085], [chest.front, -0.02]),
            plus(shoulder, [X, side * -0.02], [chest.up, -0.03], [chest.front, -0.012]),
          ],
          radii: [0.058, 0.036],
        },
      ]
    }),
  ]
}

const cell = 0.022
/** How sharp the parts run into each other: higher is sharper. */
const sharp = 95
const reach = 0.045
const most = 16000
/**
 * One skin around all parts. The parts melt together where they meet, so a shoulder grows out of the
 * chest. Made with "surface nets": a grid, with a corner of the skin in each cell that it crosses.
 */
class Skin {
  readonly geometry = new BufferGeometry()
  private readonly place = new BufferAttribute(new Float32Array(most * 3), 3)
  private readonly normal = new BufferAttribute(new Float32Array(most * 3), 3)
  private readonly index = new BufferAttribute(new Uint32Array(most * 6), 1)
  private field = new Float32Array(0)
  private near = new Float32Array(0)
  private corner = new Int32Array(0)
  /** The places on the grid that are near a part: only those are looked at. */
  private used = new Int32Array(0)
  private uses = 0
  constructor() {
    for (const each of [this.place, this.normal, this.index]) each.setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('position', this.place)
    this.geometry.setAttribute('normal', this.normal)
    this.geometry.setIndex(this.index)
  }
  update(parts: Part[]) {
    const low = [Infinity, Infinity, Infinity]
    const high = [-Infinity, -Infinity, -Infinity]
    for (const { points, radii, wide } of parts)
      points.forEach((point, at) =>
        point.toArray().forEach((value, axis) => {
          const far = radii[at]! * (axis ? 1 : (wide?.[at] ?? 1)) + reach + cell
          low[axis] = Math.min(low[axis]!, value - far)
          high[axis] = Math.max(high[axis]!, value + far)
        }),
      )
    const from = low.map((each) => Math.floor(each / cell)) as [number, number, number]
    const [nx, ny, nz] = high.map((each, axis) => Math.ceil(each / cell) - from[axis]! + 1) as [
      number,
      number,
      number,
    ]
    const slab = nx * ny
    const size = slab * nz
    if (this.field.length < size) {
      this.field = new Float32Array(size)
      this.near = new Float32Array(size).fill(9)
      this.corner = new Int32Array(size)
      this.used = new Int32Array(size)
    }
    const { field, corner } = this
    field.fill(-1, 0, size)
    this.uses = 0
    for (const part of parts) this.add(part, from, nx, ny, nz)
    // From here on: how deep under the skin, in metres. Below zero is outside.
    const { used: close, uses } = this
    for (let n = 0; n < uses; n++) {
      const at = close[n]!
      field[at] = Math.log(field[at]!) / sharp
    }
    const places = this.place.array as Float32Array
    const normals = this.normal.array as Float32Array
    const indices = this.index.array as Uint32Array
    let corners = 0
    let used = 0
    const steps = [1, nx, slab]
    const near = (at: number) => Math.max(field[at]!, -reach)
    const cells: number[] = []
    for (let n = 0; n < uses; n++) {
      const at = close[n]!
      // Too deep, or too far out, for the skin to cross this cell.
      if (Math.abs(field[at]!) > cell * 1.9) continue
      const z = Math.floor(at / slab)
      const y = Math.floor((at - z * slab) / nx)
      const x = at - z * slab - y * nx
      let inside = 0
      for (let c = 0; c < 8; c++)
        if (field[at + (c & 1) + ((c >> 1) & 1) * nx + (c >> 2) * slab]! > 0) inside++
      if (inside === 0 || inside === 8 || corners >= most) continue
      let sx = 0
      let sy = 0
      let sz = 0
      let count = 0
      for (let c = 0; c < 8; c++)
        for (let axis = 0; axis < 3; axis++) {
          if (c & (1 << axis)) continue
          const cx = c & 1
          const cy = (c >> 1) & 1
          const cz = c >> 2
          const a = field[at + cx + cy * nx + cz * slab]!
          const b = field[at + cx + cy * nx + cz * slab + steps[axis]!]!
          if (a > 0 === b > 0) continue
          const t = a / (a - b)
          sx += cx + (axis === 0 ? t : 0)
          sy += cy + (axis === 1 ? t : 0)
          sz += cz + (axis === 2 ? t : 0)
          count++
        }
      sx /= count
      sy /= count
      sz /= count
      // Which way is out: the slope of the field, smoothed over the cell.
      let gx = 0
      let gy = 0
      let gz = 0
      for (let c = 0; c < 8; c++) {
        const cx = c & 1
        const cy = (c >> 1) & 1
        const cz = c >> 2
        const part = (cx ? sx : 1 - sx) * (cy ? sy : 1 - sy) * (cz ? sz : 1 - sz)
        const n = at + cx + cy * nx + cz * slab
        gx += part * (near(n - 1) - near(n + 1))
        gy += part * (near(n - nx) - near(n + nx))
        gz += part * (near(n - slab) - near(n + slab))
      }
      const long = Math.hypot(gx, gy, gz) || 1
      places[corners * 3] = (from[0] + x + sx) * cell
      places[corners * 3 + 1] = (from[1] + y + sy) * cell
      places[corners * 3 + 2] = (from[2] + z + sz) * cell
      normals[corners * 3] = gx / long
      normals[corners * 3 + 1] = gy / long
      normals[corners * 3 + 2] = gz / long
      corner[at] = corners++
      cells.push(at)
    }
    cells.forEach((at, c) => {
      const here = field[at]! > 0
      for (let axis = 0; axis < 3; axis++) {
        if (here === field[at + steps[axis]!]! > 0 || used + 6 > indices.length) continue
        const u = steps[(axis + 1) % 3]!
        const v = steps[(axis + 2) % 3]!
        const a = corner[at - u - v]!
        const b = corner[at - v]!
        const d = corner[at - u]!
        const turn = here ? [a, b, c, a, c, d] : [a, c, b, a, d, c]
        for (const each of turn) indices[used++] = each
      }
    })
    this.geometry.setDrawRange(0, used)
    for (const each of [this.place, this.normal, this.index]) each.needsUpdate = true
  }
  private add(
    { points, radii, wide }: Part,
    from: [number, number, number],
    nx: number,
    ny: number,
    nz: number,
  ) {
    const { field, near } = this
    const touched: number[] = []
    for (let n = 0; n < points.length - 1; n++) {
      const a = points[n]!
      const b = points[n + 1]!
      const [ra, rb] = [radii[n]!, radii[n + 1]!]
      const [wa, wb] = [wide?.[n] ?? 1, wide?.[n + 1] ?? 1]
      const r = Math.max(ra, rb) + reach
      const rx = Math.max(ra * wa, rb * wb) + reach
      const range = (p: number, q: number, far: number, axis: 0 | 1 | 2, end: number) => [
        Math.max(0, Math.ceil((Math.min(p, q) - far) / cell) - from[axis]),
        Math.min(end - 1, Math.floor((Math.max(p, q) + far) / cell) - from[axis]),
      ]
      const [x0, x1] = range(a.x, b.x, rx, 0, nx) as [number, number]
      const [y0, y1] = range(a.y, b.y, r, 1, ny) as [number, number]
      const [z0, z1] = range(a.z, b.z, r, 2, nz) as [number, number]
      const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z]
      const flat = dy * dy + dz * dz || 1
      const square = dx * dx + flat
      for (let z = z0; z <= z1; z++) {
        const pz = (from[2] + z) * cell - a.z
        for (let y = y0; y <= y1; y++) {
          const py = (from[1] + y) * cell - a.y
          // A row that stays too far away, seen from the side.
          const side = Math.max(0, Math.min(1, (py * dy + pz * dz) / flat))
          if ((py - dy * side) ** 2 + (pz - dz * side) ** 2 > r * r) continue
          for (let x = x0; x <= x1; x++) {
            const px = (from[0] + x) * cell - a.x
            const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / square))
            const w = wa + (wb - wa) * t
            const ex = (px - dx * t) / w
            const ey = py - dy * t
            const ez = pz - dz * t
            const apart = ex * ex + ey * ey + ez * ez
            if (apart > r * r) continue
            const far = Math.sqrt(apart)
            let d = far - ra - (rb - ra) * t
            if (w !== 1 && far > 0) d /= Math.sqrt((ex * ex) / (w * w) + ey * ey + ez * ez) / far
            if (d > reach) continue
            const at = x + y * nx + z * nx * ny
            if (near[at] === 9) touched.push(at)
            if (d < near[at]!) near[at] = d
          }
        }
      }
    }
    for (const at of touched) {
      if (field[at] === -1) {
        field[at] = 0
        this.used[this.uses++] = at
      }
      field[at]! += Math.exp(-sharp * near[at]!)
      near[at] = 9
    }
  }
}

const round = 18
/** The shape of a muscle: an oval at each row, with its fibres as fine lines and pale tendons. */
class Meat {
  readonly geometry = new BufferGeometry()
  private readonly place = new BufferAttribute(new Float32Array(rows * round * 3), 3)
  private readonly colour = new BufferAttribute(new Float32Array(rows * round * 3), 3)
  constructor() {
    this.geometry.setAttribute('position', this.place)
    this.geometry.setAttribute('color', this.colour)
    const index: number[] = []
    for (let row = 0; row < rows - 1; row++)
      for (let n = 0; n < round; n++) {
        const a = row * round + n
        const b = row * round + ((n + 1) % round)
        index.push(a, b, a + round, b, b + round, a + round)
      }
    this.geometry.setIndex(index)
  }
  update({ middle, half, belly, thick, volume }: Muscle, flesh: Color, tendon: Color) {
    let room = 0
    // Across the way it runs, as a slanting edge does not make it wider.
    for (let row = 1; row < rows; row++)
      room +=
        Math.PI *
        belly[row]! *
        new Vector3().crossVectors(middle[row]!.clone().sub(middle[row - 1]!), half[row]!).length()
    // Longer makes it thinner: its volume stays the same.
    const deep = volume ? Math.min(0.026, (volume * 1e-6) / room) : thick!
    const colour = new Color()
    const point = new Vector3()
    for (let row = 0; row < rows; row++) {
      const way = middle[Math.min(rows - 1, row + 1)]!.clone()
        .sub(middle[Math.max(0, row - 1)]!)
        .normalize()
      const out = new Vector3().crossVectors(way, half[row]!).normalize()
      const by = Math.max(0.0022, deep * belly[row]!)
      for (let n = 0; n < round; n++) {
        const angle = (n / round) * Math.PI * 2
        point
          .copy(middle[row]!)
          .addScaledVector(half[row]!, Math.cos(angle))
          .addScaledVector(out, by * Math.sin(angle))
        this.place.setXYZ(row * round + n, point.x, point.y, point.z)
        colour
          .copy(tendon)
          .lerp(flesh, Math.min(1, belly[row]! * 2.4))
          .multiplyScalar(n % 2 ? 1 : 0.8)
        this.colour.setXYZ(row * round + n, colour.r, colour.g, colour.b)
      }
    }
    this.place.needsUpdate = true
    this.colour.needsUpdate = true
    this.geometry.computeVertexNormals()
  }
}

export function createGlass(group: Group) {
  const hidden = new MeshStandardMaterial({ colorWrite: false })
  const shell = new MeshStandardMaterial({
    roughness: 0.25,
    transparent: true,
    depthWrite: false,
    side: FrontSide,
  })
  // Clear in the middle and milky at the edge, as glass is.
  shell.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rim = 1.0 - abs(dot(normalize(vViewPosition), normal));
       diffuseColor.a = mix(0.2, 0.92, pow(rim, 1.6));
       #include <opaque_fragment>`,
    )
  }
  const skin = new Skin()
  // First only its depth, so that the parts of the body do not show through each other.
  for (const [at, material] of [hidden, shell].entries()) {
    const mesh = new Mesh(skin.geometry, material)
    mesh.castShadow = at === 0
    mesh.renderOrder = at + 1
    mesh.frustumCulled = false
    group.add(mesh)
  }
  const meat: { shape: Meat; mesh: Mesh; material: MeshStandardMaterial }[] = []
  const pool = (at: number) => {
    if (!meat[at]) {
      const shape = new Meat()
      const material = new MeshStandardMaterial({ roughness: 0.55, vertexColors: true })
      const mesh = new Mesh(shape.geometry, material)
      mesh.frustumCulled = false
      group.add(mesh)
      meat[at] = { shape, mesh, material }
    }
    return meat[at]
  }
  let palette: Palette
  const pale = new Color()
  let drawn = ''
  return {
    recolour(next: Palette) {
      palette = next
      drawn = ''
      shell.color.copy(next.edge).lerp(next.text, next.dark ? 0.25 : 0.1)
      pale.copy(next.edge).lerp(next.dark ? next.text : next.card, 0.55)
    },
    update(body: Body, levels: Levels) {
      // Turning it, or holding still, leaves the body as it is.
      const now = JSON.stringify([body, levels])
      if (now === drawn) return
      drawn = now
      const shape = anatomy(body)
      skin.update(partsOf(shape))
      const shown = musclesOf(shape).filter(({ zone }) => levels[zone])
      shown.forEach((muscle, at) => {
        const { kind, level } = levels[muscle.zone]!
        const each = pool(at)
        const flesh = pale.clone().lerp(palette[kind], 0.4 + 0.6 * level)
        if (palette.dark) flesh.multiplyScalar(0.72)
        each.mesh.visible = true
        each.shape.update(muscle, flesh, pale)
        each.material.emissive.copy(flesh)
        each.material.emissiveIntensity = (palette.dark ? 0.12 : 0.16) * (0.3 + 0.7 * level)
      })
      for (const each of meat.slice(shown.length)) each.mesh.visible = false
    },
  }
}
