// PROTOTYPE for ticket 208, throwaway. Six ways to draw the same joints. Each one has to show which
// parts stretch and which parts work.
import {
  Color,
  CylinderGeometry,
  FrontSide,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Camera,
  type Material,
} from 'three'
import type { Body, V } from './figure.ts'
import type { Style } from './options.ts'
import type { Kind, Zone } from './stretches.ts'
import { along, bent, Tube } from './tube.ts'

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
export interface Figure {
  recolour: (palette: Palette) => void
  update: (body: Body, levels: Levels, camera: Camera) => void
}

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const vector = (each: V) => new Vector3(...each)
const plus = (from: Vector3, ...parts: [Vector3, number][]) =>
  parts.reduce((sum, [way, by]) => sum.addScaledVector(way, by), from.clone())
const basis = (x: Vector3, y: Vector3, z: Vector3) =>
  new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
const clamp = (t: number) => Math.max(0, Math.min(1, t))

/** The joints as vectors, with what is front, back and inside. */
function anatomy(body: Body) {
  const spine = body.spine.map(vector)
  const up = spine[1]!.clone().sub(spine[0]!).normalize()
  const front = new Vector3().crossVectors(X, up)
  const headUp = spine[5]!.clone().sub(spine[4]!).normalize()
  const headFront = new Vector3().crossVectors(X, headUp)
  const legs = body.legs.map((leg) => {
    const hip = vector(leg.hip)
    const knee = vector(leg.knee)
    const ankle = vector(leg.ankle)
    const toes = vector(leg.toes)
    const kneecap = vector(leg.kneecap)
    const way = knee.clone().sub(hip).normalize()
    const inside = new Vector3().crossVectors(way, kneecap).multiplyScalar(leg.side)
    const top = knee.clone().sub(ankle)
    top.addScaledVector(toes, -top.dot(toes)).normalize()
    return { side: leg.side, hip, knee, ankle, toes, kneecap, way, inside, top }
  })
  const arms = body.arms.map((arm, at) => ({
    side: at ? 1 : -1,
    shoulder: vector(arm.shoulder),
    elbow: vector(arm.elbow),
    hand: vector(arm.hand),
  }))
  return { spine, up, front, headUp, headFront, legs, arms }
}
type Anatomy = ReturnType<typeof anatomy>

/** A smooth curve through the points, evenly cut. */
function through(points: Vector3[], count: number) {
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
const torsoPath = ({ spine, up }: Anatomy, count: number) =>
  through(
    [plus(spine[0]!, [up, -0.05]), ...spine.slice(0, 5), spine[4]!.clone().lerp(spine[5]!, 0.7)],
    count,
  )

/** Where the muscles run, each from end to end. Ten: two of every zone. */
function muscles({ spine, up, front, legs, arms }: Anatomy): { zone: Zone; path: Vector3[] }[] {
  return [
    ...legs.flatMap(({ side, hip, knee, ankle, kneecap, way, inside }) => {
      const on = (far: number, out: Vector3, by: number) =>
        plus(hip.clone().lerp(knee, far), [out, by])
      const calf = ankle.clone().sub(knee).normalize()
      return [
        {
          zone: 'inner' as const,
          path: [
            plus(spine[0]!, [up, -0.05], [front, 0.045], [X, side * 0.03]),
            on(0.3, inside, 0.05),
            on(0.62, inside, 0.05),
            on(0.95, inside, 0.034),
          ],
        },
        {
          zone: 'back' as const,
          path: [
            plus(spine[0]!, [up, -0.06], [front, -0.03], [X, side * 0.075]),
            on(0.3, kneecap, -0.056),
            on(0.65, kneecap, -0.052),
            plus(knee, [kneecap, -0.036], [calf, 0.05]),
          ],
        },
        {
          zone: 'hips' as const,
          path: [
            plus(spine[0]!, [up, 0.11], [front, 0.055], [X, side * 0.06]),
            plus(spine[0]!, [up, 0.03], [front, 0.085], [X, side * 0.085]),
            plus(hip, [kneecap, 0.062], [way, 0.09]),
            on(0.42, kneecap, 0.052),
          ],
        },
      ]
    }),
    ...[-1, 1].map((side) => ({
      zone: 'spine' as const,
      path: [0, 1, 2, 3, 4].map((at) => {
        const way = spine[Math.min(5, at + 1)]!.clone()
          .sub(spine[Math.max(0, at - 1)]!)
          .normalize()
        const back = new Vector3().crossVectors(way, X)
        return plus(
          spine[at]!,
          [back, at === 4 ? 0.035 : 0.072],
          [X, side * (at === 4 ? 0.02 : 0.035)],
        )
      }),
    })),
    ...arms.map(({ side, shoulder, elbow }) => {
      const arm = elbow.clone().sub(shoulder).normalize()
      const out = plus(X.clone().multiplyScalar(side), [arm, -arm.x * side]).normalize()
      return {
        zone: 'shoulders' as const,
        path: [
          plus(spine[3]!, [X, side * 0.05]),
          plus(shoulder, [arm, -0.045], [X, -side * 0.01]),
          plus(shoulder, [out, 0.04], [arm, 0.04]),
          plus(shoulder.clone().lerp(elbow, 0.62), [out, 0.022]),
        ],
      }
    }),
  ]
}

const torsoWide = [
  [0, 0.105],
  [0.06, 0.128],
  [0.21, 0.106],
  [0.38, 0.134],
  [0.48, 0.156],
  [0.545, 0.152],
  [0.6, 0.088],
  [0.635, 0.05],
  [0.74, 0.046],
] as const
const torsoDeep = [
  [0, 0.085],
  [0.06, 0.098],
  [0.21, 0.082],
  [0.38, 0.096],
  [0.48, 0.088],
  [0.545, 0.066],
  [0.6, 0.05],
  [0.635, 0.047],
  [0.74, 0.046],
] as const
const legSoft = [
  [0, 0.082],
  [0.16, 0.079],
  [0.36, 0.055],
  [0.42, 0.053],
  [0.47, 0.048],
  [0.56, 0.051],
  [0.74, 0.034],
  [0.84, 0.031],
] as const
const armSoft = [
  [0, 0.05],
  [0.07, 0.05],
  [0.24, 0.034],
  [0.29, 0.034],
  [0.35, 0.036],
  [0.5, 0.024],
  [0.56, 0.023],
] as const
// Of someone who trains.
const torsoStrongWide = [
  [0, 0.11],
  [0.05, 0.135],
  [0.2, 0.1],
  [0.34, 0.138],
  [0.46, 0.172],
  [0.53, 0.166],
  [0.59, 0.1],
  [0.635, 0.054],
  [0.74, 0.05],
] as const
const torsoStrongDeep = [
  [0, 0.09],
  [0.05, 0.108],
  [0.2, 0.078],
  [0.36, 0.102],
  [0.46, 0.096],
  [0.54, 0.074],
  [0.59, 0.056],
  [0.635, 0.05],
  [0.74, 0.048],
] as const
const legStrong = [
  [0, 0.092],
  [0.12, 0.092],
  [0.34, 0.06],
  [0.42, 0.055],
  [0.47, 0.05],
  [0.55, 0.06],
  [0.74, 0.034],
  [0.84, 0.031],
] as const
const armStrong = [
  [0, 0.06],
  [0.06, 0.06],
  [0.16, 0.046],
  [0.25, 0.036],
  [0.34, 0.042],
  [0.5, 0.025],
  [0.56, 0.024],
] as const

const ball = new SphereGeometry(1, 28, 20)
const soft = { roughness: 0.72, metalness: 0 }

/** Puts meshes in the group, with a shadow. */
const adder =
  (group: Group) =>
  (geometry: BufferGeometry, material: Material, shadow = true) => {
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = shadow
    mesh.receiveShadow = shadow
    mesh.frustumCulled = false
    group.add(mesh)
    return mesh
  }
type Add = ReturnType<typeof adder>

/** Head, hands and feet of the smooth figures. */
function ends(add: Add, material: Material) {
  const head = add(ball, material)
  const nose = add(ball, material)
  const feet = [add(ball, material), add(ball, material)]
  const hands = [add(ball, material), add(ball, material)]
  return {
    meshes: [head, nose, ...feet, ...hands],
    update({ spine, headUp, headFront, legs, arms }: Anatomy) {
      head.position.copy(spine[5]!)
      head.scale.set(0.09, 0.112, 0.1)
      head.quaternion.copy(basis(X, headUp, headFront))
      nose.position.copy(plus(spine[5]!, [headFront, 0.098], [headUp, -0.012]))
      nose.scale.set(0.014, 0.02, 0.016)
      nose.quaternion.copy(head.quaternion)
      legs.forEach(({ ankle, toes, top }, at) => {
        feet[at]!.scale.set(0.038, 0.032, 0.108)
        feet[at]!.position.copy(plus(ankle, [toes, 0.058], [top, -0.014]))
        feet[at]!.quaternion.copy(basis(new Vector3().crossVectors(top, toes), top, toes))
      })
      arms.forEach(({ elbow, hand }, at) => {
        hands[at]!.scale.set(0.033, 0.045, 0.033)
        hands[at]!.position.copy(hand)
        hands[at]!.quaternion.setFromUnitVectors(Y, hand.clone().sub(elbow).normalize())
      })
    },
  }
}

type Stops = readonly (readonly [number, number])[]
type Paint = (distance: number, out: Vector3) => Color
/** Torso, legs and arms as soft tubes. */
function skin(
  add: Add,
  material: Material,
  shape: { wide: Stops; deep: Stops; leg: Stops; arm: Stops },
  around = 20,
) {
  const torso = new Tube(40, around)
  const legs = [new Tube(36, around), new Tube(36, around)]
  const arms = [new Tube(27, around), new Tube(27, around)]
  const meshes = [torso, ...legs, ...arms].map((each) => add(each.geometry, material))
  return {
    meshes,
    update(
      body: Anatomy,
      paint: { torso: Paint; leg: (at: number) => Paint; arm: (at: number) => Paint },
    ) {
      torso.update(
        torsoPath(body, 40),
        (at) => along(shape.wide, at),
        (at) => along(shape.deep, at),
        paint.torso,
        X,
      )
      body.legs.forEach(({ hip, knee, ankle, kneecap }, at) =>
        legs[at]!.update(
          bent(hip, knee, ankle, 0.04, 36),
          (each) => along(shape.leg, each),
          (each) => along(shape.leg, each),
          paint.leg(at),
          kneecap,
        ),
      )
      body.arms.forEach(({ shoulder, elbow, hand }, at) =>
        arms[at]!.update(
          bent(shoulder, elbow, hand, 0.045, 27),
          (each) => along(shape.arm, each),
          (each) => along(shape.arm, each),
          paint.arm(at),
          new Vector3(0.2, 0.3, 1),
        ),
      )
    },
  }
}

/** Colours from quiet to full, by how much a part has to do. */
const shade = (quiet: Color, palette: Palette, each: Levels[Zone]) =>
  each ? quiet.clone().lerp(palette[each.kind], 0.35 + 0.65 * each.level) : quiet

/** As it was: the whole thigh has the colour. */
function smooth(add: Add): Figure {
  const colours = new MeshStandardMaterial({ ...soft, vertexColors: true })
  const plain = new MeshStandardMaterial(soft)
  const tubes = skin(add, colours, { wide: torsoWide, deep: torsoDeep, leg: legSoft, arm: armSoft })
  const rest = ends(add, plain)
  let palette: Palette
  return {
    recolour(next) {
      palette = next
      plain.color.copy(next.text).lerp(next.edge, next.dark ? 0.12 : 0.6)
    },
    update(body, levels) {
      const shape = anatomy(body)
      const quiet = () => plain.color
      const thigh: Stops = [
        [0, 0],
        [0.03, 0.2],
        [0.1, 1],
        [0.34, 1],
        [0.44, 0],
      ]
      const colour = levels.inner || levels.back ? palette.stretches : palette.works
      tubes.update(shape, {
        torso: quiet,
        leg: () => (each) => plain.color.clone().lerp(colour, along(thigh, each)),
        arm: () => quiet,
      })
      rest.update(shape)
    },
  }
}

/** Spindles along the muscles, for Glass and Bands. */
function spindles(add: Add, order?: number) {
  const made = Array.from({ length: 10 }, () => {
    const tube = new Tube(26, 14)
    const material = new MeshStandardMaterial({ roughness: 0.5 })
    const mesh = add(tube.geometry, material)
    if (order !== undefined) mesh.renderOrder = order
    return { tube, material, mesh }
  })
  return {
    update(
      body: Anatomy,
      levels: Levels,
      look: {
        quiet: Color
        palette: Palette
        glow: number
        radius: (each: Levels[Zone], zone: Zone) => number
        ends: number
      },
    ) {
      muscles(body).forEach(({ zone, path }, at) => {
        const { tube, material, mesh } = made[at]!
        const each = levels[zone]
        const radius = look.radius(each, zone)
        mesh.visible = radius > 0
        if (!mesh.visible) return
        const points = through(path, 26)
        const total = points.reduce(
          (sum, point, n) => sum + (n ? point.distanceTo(points[n - 1]!) : 0),
          0,
        )
        const thick = (distance: number) =>
          Math.max(look.ends, radius * Math.sin(Math.PI * clamp(distance / total)) ** 0.7)
        const white = new Color(1, 1, 1)
        tube.update(points, thick, thick, () => white, new Vector3(0.31, 0.4, 0.86))
        material.color.copy(shade(look.quiet, look.palette, each))
        material.emissive.copy(material.color)
        material.emissiveIntensity = each ? look.glow * (0.3 + 0.7 * each.level) : 0
      })
    },
  }
}

/** 1. A body of glass: the muscles at work glow inside it. */
function glass(add: Add): Figure {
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
  const shape = { wide: torsoWide, deep: torsoDeep, leg: legSoft, arm: armSoft }
  const inside = spindles(add, 0)
  // First only its depth, so that the parts of the body do not show through each other.
  const layers = [hidden, shell].map((material, at) => {
    const quiet: Add = (geometry) => {
      const mesh = add(geometry, material, at === 0)
      mesh.receiveShadow = false
      mesh.renderOrder = at + 1
      return mesh
    }
    return { tubes: skin(quiet, material, shape), rest: ends(quiet, material) }
  })
  let palette: Palette
  const quiet = new Color()
  const white = new Color(1, 1, 1)
  const none = () => white
  return {
    recolour(next) {
      palette = next
      shell.color.copy(next.edge).lerp(next.text, next.dark ? 0.25 : 0.1)
      quiet.copy(shell.color).lerp(next.card, 0.3)
    },
    update(body, levels) {
      const shaped = anatomy(body)
      inside.update(shaped, levels, {
        quiet,
        palette,
        glow: palette.dark ? 0.55 : 0.3,
        ends: 0.008,
        radius: (each, zone) => (each ? (zone === 'spine' ? 0.024 : 0.036) : 0),
      })
      for (const { tubes, rest } of layers) {
        tubes.update(shaped, { torso: none, leg: () => none, arm: () => none })
        rest.update(shaped)
      }
    },
  }
}

/** 2. A real stick figure: thin lines, and thick colour on the parts at work. */
function lines(add: Add): Figure {
  const ink = new MeshStandardMaterial({ roughness: 0.9 })
  const sticks = Array.from({ length: 9 }, (_, at) => new Tube(at < 1 ? 40 : 24, 12))
  sticks.forEach((each) => add(each.geometry, ink))
  const head = add(new TorusGeometry(0.095, 0.017, 14, 48), ink)
  const marks = Array.from({ length: 9 }, () => {
    const material = new MeshStandardMaterial({ roughness: 0.55 })
    const tube = new Tube(24, 18)
    return { tube, material, mesh: add(tube.geometry, material) }
  })
  let palette: Palette
  const white = new Color(1, 1, 1)
  const r = 0.017
  return {
    recolour(next) {
      palette = next
      ink.color.copy(next.text)
    },
    update(body, levels, camera) {
      const shape = anatomy(body)
      const { spine, legs, arms, up, front } = shape
      const stick = (tube: Tube, points: Vector3[], radius: (at: number) => number = () => r) =>
        tube.update(points, radius, radius, () => white, new Vector3(0.31, 0.4, 0.86))
      const line = (a: Vector3, b: Vector3) => through([a, b], 24)
      stick(
        sticks[0]!,
        through([...spine.slice(0, 5), spine[4]!.clone().lerp(spine[5]!, 0.12)], 40),
      )
      stick(sticks[1]!, line(legs[0]!.hip, legs[1]!.hip))
      stick(sticks[2]!, line(arms[0]!.shoulder, arms[1]!.shoulder))
      legs.forEach(({ hip, knee, ankle, toes }, at) => {
        stick(sticks[3 + at]!, bent(hip, knee, ankle, 0.03, 24))
        stick(sticks[7 + at]!, line(ankle, plus(ankle, [toes, 0.14])))
      })
      arms.forEach(({ shoulder, elbow, hand }, at) =>
        stick(sticks[5 + at]!, bent(shoulder, elbow, hand, 0.03, 24)),
      )
      head.position.copy(spine[5]!)
      head.quaternion.copy(camera.quaternion)
      const mark = (at: number, each: Levels[Zone], points: Vector3[], radius: number) => {
        const { tube, material, mesh } = marks[at]!
        mesh.visible = each !== undefined
        if (!each) return
        material.color.copy(shade(palette.edge, palette, each))
        const wide = radius * (0.7 + 0.3 * each.level)
        stick(tube, points, () => wide)
      }
      legs.forEach(({ hip, knee, way, kneecap, side }, at) => {
        mark(
          at,
          levels.inner ?? levels.back,
          line(hip.clone().lerp(knee, 0.2), hip.clone().lerp(knee, 0.9)),
          0.046,
        )
        mark(
          2 + at,
          levels.hips,
          through(
            [
              plus(spine[0]!, [up, 0.11], [front, 0.03], [X, side * 0.06]),
              plus(spine[0]!, [up, 0.02], [front, 0.055], [X, side * 0.09]),
              plus(hip, [way, 0.1], [kneecap, 0.05]),
            ],
            24,
          ),
          0.034,
        )
      })
      mark(4, levels.spine, through(spine.slice(0, 5), 24), 0.046)
      arms.forEach(({ shoulder, elbow }, at) =>
        mark(5 + at, levels.shoulders, line(shoulder, shoulder.clone().lerp(elbow, 0.75)), 0.04),
      )
      marks[7]!.mesh.visible = false
      marks[8]!.mesh.visible = false
    },
  }
}

/** A climbing hold: a ball that is a bit off, never the same twice. */
function holdShape(seed: number) {
  const geometry = new SphereGeometry(1, 30, 22)
  const place = geometry.attributes.position!
  const point = new Vector3()
  for (let at = 0; at < place.count; at++) {
    point.fromBufferAttribute(place, at)
    const { x, y, z } = point
    const by =
      1 +
      0.1 * Math.sin(2.3 * x + seed) * Math.cos(1.7 * y + seed * 2) +
      0.09 * Math.sin(3.1 * z + seed * 3) +
      0.06 * Math.sin(4.2 * y - 2.6 * x + seed * 5)
    // Fuller than an egg, more like a stone.
    const full = 1 + 0.5 * y * y * (1 - y * y)
    place.setXYZ(at, x * by * full, y * (0.94 + 0.06 * by), z * by * full)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** 3. Built from climbing holds, each with its bolt. The parts at work are the coloured holds. */
function holds(add: Add): Figure {
  const bolt = new MeshStandardMaterial({ roughness: 0.4, metalness: 0.5 })
  const disc = new CylinderGeometry(0.0135, 0.0135, 0.012, 18)
  const make = (seed: number) => {
    const material = new MeshStandardMaterial({ roughness: 0.95 })
    return { material, mesh: add(holdShape(seed), material), bolt: add(disc, bolt, false) }
  }
  const parts = Array.from({ length: 16 }, (_, at) => make(at * 1.37 + 0.4))
  let palette: Palette
  const quiet = [new Color(), new Color()]
  return {
    recolour(next) {
      palette = next
      quiet[0]!.copy(next.edge).lerp(next.dark ? next.text : next.card, next.dark ? 0.5 : 0.42)
      quiet[1]!.copy(next.edge).lerp(next.dark ? next.text : next.card, next.dark ? 0.3 : 0.24)
      bolt.color.copy(next.dark ? next.card : next.text)
    },
    update(body, levels) {
      const { spine, up, front, headUp, headFront, legs, arms } = anatomy(body)
      let at = 0
      const put = (
        from: Vector3,
        to: Vector3,
        wide: number,
        deep: number,
        face: Vector3,
        zone?: Levels[Zone],
      ) => {
        const part = parts[at]!
        const way = to.clone().sub(from)
        const size = way.length()
        way.normalize()
        const out = plus(face, [way, -face.dot(way)]).normalize()
        part.mesh.position.copy(from).lerp(to, 0.5)
        part.mesh.scale.set(wide, size / 2, deep)
        part.mesh.quaternion.copy(basis(new Vector3().crossVectors(way, out), way, out))
        part.material.color.copy(shade(quiet[at % 2]!, palette, zone))
        part.bolt.position.copy(part.mesh.position).addScaledVector(out, deep * 1.08)
        part.bolt.quaternion.setFromUnitVectors(Y, out)
        at++
      }
      const faceOf = (n: number) =>
        new Vector3().crossVectors(X, spine[n + 1]!.clone().sub(spine[n]!).normalize())
      put(
        plus(spine[0]!, [up, -0.075]),
        plus(spine[0]!, [up, 0.085]),
        0.145,
        0.095,
        front,
        levels.hips,
      )
      put(
        plus(spine[0]!, [up, 0.085]),
        spine[2]!.clone().lerp(spine[1]!, 0.35),
        0.108,
        0.08,
        faceOf(1),
        levels.spine,
      )
      put(
        spine[2]!.clone().lerp(spine[1]!, 0.3),
        spine[3]!.clone().lerp(spine[4]!, 0.45),
        0.15,
        0.095,
        faceOf(2),
        levels.spine,
      )
      put(
        plus(spine[5]!, [headUp, -0.13]),
        plus(spine[5]!, [headUp, 0.115]),
        0.088,
        0.096,
        headFront,
      )
      for (const { hip, knee, ankle, toes, kneecap, top } of legs) {
        put(
          hip.clone().lerp(knee, 0.02),
          hip.clone().lerp(knee, 1.02),
          0.078,
          0.08,
          kneecap,
          levels.inner ?? levels.back,
        )
        put(knee.clone().lerp(ankle, -0.06), knee.clone().lerp(ankle, 1), 0.05, 0.052, kneecap)
        put(plus(ankle, [toes, -0.045]), plus(ankle, [toes, 0.16]), 0.04, 0.034, top)
      }
      for (const { side, shoulder, elbow, hand } of arms) {
        const face = new Vector3(side, 0.2, 0.5)
        put(
          shoulder.clone().lerp(elbow, -0.14),
          shoulder.clone().lerp(elbow, 0.93),
          0.05,
          0.05,
          face,
          levels.shoulders,
        )
        put(elbow.clone().lerp(hand, 0.05), elbow.clone().lerp(hand, 0.94), 0.037, 0.037, face)
        put(elbow.clone().lerp(hand, 0.93), elbow.clone().lerp(hand, 1.18), 0.034, 0.034, face)
      }
    },
  }
}

/** 4. A trained body, with each muscle painted where it is. */
function muscular(add: Add): Figure {
  const colours = new MeshStandardMaterial({ roughness: 0.6, vertexColors: true })
  const plain = new MeshStandardMaterial({ roughness: 0.6 })
  const shape = { wide: torsoStrongWide, deep: torsoStrongDeep, leg: legStrong, arm: armStrong }
  const tubes = skin(add, colours, shape, 44)
  const rest = ends(add, plain)
  let palette: Palette
  return {
    recolour(next) {
      palette = next
      plain.color.copy(next.edge).lerp(next.dark ? next.text : next.card, next.dark ? 0.55 : 0.22)
    },
    update(body, levels) {
      const shaped = anatomy(body)
      const { spine, legs } = shaped
      /** A patch on the side that `way` points to, with a soft edge. */
      const patch = (out: Vector3, way: Vector3, width: number) =>
        clamp((out.dot(way) - width) / 0.16)
      const put = (colour: Color, each: Levels[Zone], much: number) =>
        each ? colour.lerp(palette[each.kind], much * (0.35 + 0.65 * each.level)) : colour
      const middle = spine.slice(0, 5)
      tubes.update(shaped, {
        torso: (at, out) => {
          const n = Math.max(0, Math.min(3, Math.floor((at - 0.05) / 0.17)))
          const way = middle[n + 1]!.clone().sub(middle[n]!).normalize()
          const face = new Vector3().crossVectors(X, way)
          const colour = plain.color.clone()
          put(
            colour,
            levels.spine,
            patch(out, face, -2) *
              clamp((-out.dot(face) - 0.45) / 0.2) *
              along(
                [
                  [0.04, 0],
                  [0.1, 1],
                  [0.54, 1],
                  [0.66, 0],
                ],
                at,
              ),
          )
          put(
            colour,
            levels.hips,
            patch(out, face, 0.35) *
              along(
                [
                  [0, 1],
                  [0.1, 1],
                  [0.17, 0],
                ],
                at,
              ),
          )
          return put(
            colour,
            levels.shoulders,
            along(
              [
                [0.44, 0],
                [0.5, 1],
                [0.58, 1],
                [0.62, 0],
              ],
              at,
            ) * clamp((Math.abs(out.x) - 0.3) / 0.2),
          )
        },
        leg: (n) => (at, out) => {
          const { inside, kneecap } = legs[n]!
          const back = kneecap.clone().negate()
          const colour = plain.color.clone()
          put(
            colour,
            levels.back,
            patch(out, back, 0.2) *
              along(
                [
                  [0, 0.9],
                  [0.05, 1],
                  [0.34, 1],
                  [0.44, 0],
                ],
                at,
              ),
          )
          put(
            colour,
            levels.inner,
            patch(out, inside, 0.3) *
              along(
                [
                  [0, 1],
                  [0.3, 1],
                  [0.38, 0],
                ],
                at,
              ),
          )
          return put(
            colour,
            levels.hips,
            patch(out, kneecap, 0.4) *
              along(
                [
                  [0, 1],
                  [0.16, 1],
                  [0.27, 0],
                ],
                at,
              ),
          )
        },
        arm: () => (at) =>
          put(
            plain.color.clone(),
            levels.shoulders,
            along(
              [
                [0, 1],
                [0.11, 1],
                [0.18, 0],
              ],
              at,
            ),
          ),
      })
      rest.update(shaped)
    },
  }
}

/** 5. A frame with elastic bands for muscles: they tighten and light up as they stretch. */
function bands(add: Add): Figure {
  const frame = new MeshStandardMaterial({ roughness: 0.6 })
  const rods = Array.from({ length: 9 }, () => new Tube(24, 12))
  rods.forEach((each) => add(each.geometry, frame))
  const joints = Array.from({ length: 12 }, () => add(ball, frame))
  const head = add(ball, frame)
  const pelvis = add(ball, frame)
  const pulls = spindles(add)
  let palette: Palette
  const quiet = new Color()
  const white = new Color(1, 1, 1)
  return {
    recolour(next) {
      palette = next
      frame.color.copy(next.text).lerp(next.edge, next.dark ? 0.2 : 0.35)
      quiet.copy(next.edge).lerp(next.card, 0.35)
    },
    update(body, levels) {
      const shape = anatomy(body)
      const { spine, up, front, headUp, headFront, legs, arms } = shape
      const rod = (n: number, points: Vector3[], r = 0.014) =>
        rods[n]!.update(
          points,
          () => r,
          () => r,
          () => white,
          new Vector3(0.31, 0.4, 0.86),
        )
      const line = (a: Vector3, b: Vector3) => through([a, b], 24)
      rod(0, through(spine.slice(0, 6), 24), 0.017)
      rod(1, line(arms[0]!.shoulder, arms[1]!.shoulder))
      rod(2, line(legs[0]!.hip, legs[1]!.hip))
      const spots: [Vector3, number][] = []
      legs.forEach(({ hip, knee, ankle, toes }, at) => {
        rod(3 + at, bent(hip, knee, ankle, 0.01, 24))
        rod(7 + at, line(ankle, plus(ankle, [toes, 0.14])), 0.016)
        spots.push([hip, 0.034], [knee, 0.032], [ankle, 0.025])
      })
      arms.forEach(({ shoulder, elbow, hand }, at) => {
        rod(5 + at, bent(shoulder, elbow, hand, 0.01, 24))
        spots.push([shoulder, 0.03], [elbow, 0.025], [hand, 0.028])
      })
      spots.forEach(([place, r], at) => {
        joints[at]!.position.copy(place)
        joints[at]!.scale.setScalar(r)
      })
      head.position.copy(spine[5]!)
      head.scale.set(0.085, 0.108, 0.095)
      head.quaternion.copy(basis(X, headUp, headFront))
      pelvis.position.copy(spine[0]!)
      pelvis.scale.set(0.105, 0.06, 0.05)
      pelvis.quaternion.copy(basis(X, up, front))
      pulls.update(shape, levels, {
        quiet,
        palette,
        glow: palette.dark ? 0.4 : 0.2,
        ends: 0.006,
        // Tight is thinner, as with a real one.
        radius: (each) =>
          each ? 0.034 - (each.kind === 'stretches' ? 0.012 : -0.008) * each.level : 0,
      })
    },
  }
}

const makers: Record<Style, (add: Add) => Figure> = {
  D: smooth,
  '1': glass,
  '2': lines,
  '3': holds,
  '4': muscular,
  '5': bands,
}
export function createFigure(style: Style, group: Group): Figure {
  return makers[style](adder(group))
}
