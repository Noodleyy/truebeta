// PROTOTYPE for ticket 208, throwaway. One skeleton for every stretch: a pose is a handful of numbers,
// and every drawing (three.js, our own SVG, flat pictures) starts from the same joints.
export type V = readonly [number, number, number]
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const length = (a: V) => Math.hypot(...a)
const unit = (a: V): V => mul(a, 1 / (length(a) || 1))
const mix = (a: V, b: V, t: number): V => add(mul(a, 1 - t), mul(b, t))
const rad = (degrees: number) => (degrees * Math.PI) / 180

// In metres. x is to the side, y is up, z is to the front of the figure.
const thigh = 0.42
const shin = 0.42
const upperArm = 0.28
const forearm = 0.27

/** Where a knee or elbow is, between two ends, on the side that `towards` points to. */
function bend(from: V, to: V, first: number, second: number, towards: V): { joint: V; end: V } {
  const gap = sub(to, from)
  const far = Math.min(length(gap), first + second - 0.001)
  const along = unit(gap)
  const at = (first ** 2 - second ** 2 + far ** 2) / (2 * far)
  const out = unit(sub(towards, mul(along, dot(towards, along))))
  const off = Math.sqrt(Math.max(0, first ** 2 - at ** 2))
  return { joint: add(from, add(mul(along, at), mul(out, off))), end: add(from, mul(along, far)) }
}

export type Part = 'body' | 'stretched' | 'weight' | 'foot'
/** A limb: a rounded stick between two points, as thick as `ra` at one end and `rb` at the other. */
interface Limb {
  a: V
  b: V
  ra: number
  rb: number
  part: Part
  /** The torso, or one arm or leg: it has one shade. */
  group: string
}
export interface Box {
  centre: V
  size: V
}
/** The joints, for a drawing that makes its own shape around them (variant D). */
interface Body {
  /** Pelvis, waist, chest, between the shoulders, neck, head. */
  spine: V[]
  legs: { hip: V; knee: V; ankle: V; toes: V }[]
  arms: { shoulder: V; elbow: V; hand: V }[]
}
interface Dumbbell {
  centre: V
  along: V
  size: number
}
export interface Scene {
  limbs: Limb[]
  head: { centre: V; r: number }
  body: Body
  dumbbells: Dumbbell[]
  boxes: Box[]
  wall?: number
  camH?: number | undefined
  camW?: number | undefined
}
/** `camH` and `camW` are for a pose that needs another frame: the middle's height, and the width. */
export type Pose = Record<string, number>

/** Turns the numbers of a pose into joints. */
interface Joints {
  pelvis: V
  /** Degrees from straight up, to the front: low back, middle, upper back, neck, head. */
  spine: [number, number, number, number, number]
  ankle: (side: number, hip: V) => V
  kneeTowards: (side: number) => V
  toes: (side: number) => V
  hand: (
    side: number,
    at: { shoulder: V; hip: V; knee: V; ankle: V; neck: V; neckAngle: number },
  ) => V
  elbowTowards: (side: number) => V
}
function person(joints: Joints) {
  const limbs: Limb[] = []
  let group = 'torso'
  const limb = (a: V, b: V, ra: number, rb: number, part: Part = 'body') =>
    limbs.push({ a, b, ra, rb, part, group })
  const points: V[] = [joints.pelvis]
  const lengths = [0.17, 0.17, 0.17, 0.088, 0.108]
  joints.spine.forEach((angle, at) => {
    const way: V = [0, Math.cos(rad(angle)), Math.sin(rad(angle))]
    points.push(add(points[at]!, mul(way, lengths[at]!)))
  })
  const [low, waist, chest, top, neck, head] = points as [V, V, V, V, V, V]
  const body: Body = { spine: points, legs: [], arms: [] }
  limb(low, waist, 0.088, 0.078)
  limb(waist, chest, 0.078, 0.088)
  limb(chest, top, 0.088, 0.06)
  limb(top, neck, 0.045, 0.04)
  for (const side of [-1, 1]) {
    const hip = add(low, [side * 0.095, -0.01, 0])
    group = 'torso'
    limb(low, hip, 0.085, 0.078)
    group = `leg${side}`
    const { joint: knee, end: ankle } = bend(
      hip,
      joints.ankle(side, hip),
      thigh,
      shin,
      joints.kneeTowards(side),
    )
    const toes = unit(joints.toes(side))
    body.legs.push({ hip, knee, ankle, toes })
    limb(hip, knee, 0.076, 0.052, 'stretched')
    limb(knee, ankle, 0.05, 0.036)
    limb(ankle, add(ankle, mul(toes, 0.15)), 0.036, 0.028, 'foot')
    const shoulder = add(top, [side * 0.165, 0, 0])
    group = 'torso'
    limb(top, shoulder, 0.055, 0.05)
    group = `arm${side}`
    const { joint: elbow, end: hand } = bend(
      shoulder,
      joints.hand(side, { shoulder, hip, knee, ankle, neck, neckAngle: joints.spine[3] }),
      upperArm,
      forearm,
      joints.elbowTowards(side),
    )
    body.arms.push({ shoulder, elbow, hand })
    limb(shoulder, elbow, 0.045, 0.036)
    limb(elbow, hand, 0.035, 0.032)
  }
  return { limbs, head: { centre: head, r: 0.105 }, body }
}

/** The sticks of a dumbbell around `centre`, lying along `along`. */
function dumbbellLimbs({ centre, along, size }: Dumbbell): Limb[] {
  const way = unit(along)
  const between = (from: number, to: number, r: number): Limb => ({
    a: add(centre, mul(way, from * size)),
    b: add(centre, mul(way, to * size)),
    ra: r,
    rb: r,
    part: 'weight',
    group: 'weight',
  })
  return [
    between(-0.1, 0.1, 0.018),
    between(-0.12, -0.085, 0.055 * size),
    between(0.085, 0.12, 0.055 * size),
  ]
}
const withDumbbells = (figure: ReturnType<typeof person>, dumbbells: Dumbbell[]) => ({
  ...figure,
  limbs: [...figure.limbs, ...dumbbells.flatMap(dumbbellLimbs)],
  dumbbells,
})

/** Just behind the neck, where a weight rests. */
function behindNeck(neck: V, angle: number): V {
  const back: V = [0, Math.sin(rad(angle)), -Math.cos(rad(angle))]
  const down: V = [0, -Math.cos(rad(angle)), -Math.sin(rad(angle))]
  return add(neck, add(mul(back, 0.1), mul(down, 0.03)))
}

/** With the hands behind the neck, the elbows point to the side and to where the face looks. */
const elbowsOut = (side: number, angle: number): V => [
  side * 0.8,
  -0.6 * Math.sin(rad(angle)),
  0.6 * Math.cos(rad(angle)),
]

/** Sitting with the legs wide. `behind`: the hands are behind the neck, otherwise at x, y and z. */
export function pancake(p: Pose): Scene {
  const spread = rad(46)
  const up = rad(p.legs ?? 0)
  const behind = p.behind ?? 1
  const figure = person({
    pelvis: [0, 0.095, 0],
    spine: [p.s1!, p.s2!, p.s3!, p.neck!, p.head!],
    ankle: (side, hip) => [
      hip[0] + side * Math.sin(spread) * 0.84 * Math.cos(up),
      0.05 + Math.sin(up) * 0.84,
      Math.cos(spread) * 0.84 * Math.cos(up),
    ],
    kneeTowards: () => [0, 1, 0],
    toes: (side) => [side * 0.25, 1, 0.1],
    hand: (side, { neck, neckAngle }) =>
      mix(
        [side * (p.x ?? 0), p.y ?? 0, p.z ?? 0],
        add(behindNeck(neck, neckAngle), [side * 0.1, 0, 0]),
        behind,
      ),
    elbowTowards: (side) => mix([side, 0.15, 0.25], elbowsOut(side, p.neck! * 0.85), behind),
  })
  const [left, right] = figure.body.arms.map((each) => each.hand) as [V, V]
  const weights: Dumbbell[] = []
  if (p.weight) weights.push({ centre: mix(left, right, 0.5), along: [1, 0, 0], size: 1 })
  if (p.small)
    for (const hand of [left, right])
      weights.push({ centre: add(hand, [0, -0.005, 0.01]), along: [1, 0, 0], size: 0.62 })
  return { ...withDumbbells(figure, weights), boxes: [] }
}

const clamp = (t: number) => Math.max(0, Math.min(1, t))
/** Level, and square to the thigh. */
const across = ({ way }: { way: V }): V => {
  const flat = unit([-way[2], 0, way[0]])
  return flat[2] < 0 ? mul(flat, -1) : flat
}
/** `weight` goes from the hands on the shins (0), by way of the dumbbells on the floor, to on the knees (1). */
export function tailor(p: Pose): Scene {
  const up = rad(p.knees!)
  const hold = clamp(p.weight! / 0.4)
  const lift = clamp((p.weight! - 0.4) / 0.6)
  /** Where the bar lies across the thigh, just before the knee, and what is up from there. */
  const onThigh = (side: number, knee: V) => {
    const hip: V = [side * 0.095, 0.085, 0]
    const way = unit(sub(knee, hip))
    const out = unit(sub([0, 1, 0], mul(way, way[1])))
    return { bar: add(mix(hip, knee, 0.86), mul(out, 0.078)), out, way }
  }
  const weightAt = (side: number, knee: V): V =>
    add(mix([side * 0.5, 0.056, -0.02], onThigh(side, knee).bar, lift), [
      0,
      0.16 * Math.sin(Math.PI * lift),
      0,
    ])
  const figure = person({
    pelvis: [0, 0.095, 0],
    spine: [0, 0, 0, 6, 4],
    ankle: (side) => [side * 0.045, 0.05, 0.3],
    kneeTowards: (side) => [side * Math.cos(up), Math.sin(up), 0.1],
    toes: () => [0, 0.15, 1],
    hand: (side, { knee, ankle }) =>
      mix(
        add(mix(knee, ankle, 0.45), [0, 0.06, 0]),
        add(weightAt(side, knee), mul(onThigh(side, knee).out, 0.022)),
        hold,
      ),
    elbowTowards: (side) => [side, 0, -0.35],
  })
  return {
    ...withDumbbells(
      figure,
      p.none
        ? []
        : figure.body.legs.map(({ knee }, at) => ({
            centre: weightAt(at ? 1 : -1, knee),
            along: mix([0, 0, 1], across(onThigh(at ? 1 : -1, knee)), lift),
            size: 0.95,
          })),
    ),
    boxes: [],
    wall: -0.12,
  }
}

/** Standing, `wide` from the middle to each foot, on something as high as `top`. */
function standing(
  p: Pose,
  { wide, top, boxes }: { wide: number; top: number; boxes: Box[] },
): Scene {
  const foot = top + 0.045
  const side = wide - 0.095
  const pelvisY = foot + 0.01 + Math.sqrt(0.838 ** 2 - side ** 2 - p.back! ** 2)
  const behind = p.behind ?? 0
  const figure = person({
    pelvis: [0, pelvisY, -p.back!],
    spine: [p.s1!, p.s2!, p.s3!, p.neck!, p.head!],
    ankle: (each) => [each * wide, foot, 0],
    kneeTowards: () => [0, 0, 1],
    toes: (each) => [each * (wide > 0.2 ? 0.45 : 0.1), -0.1, 1],
    hand: (each, { shoulder, neck, neckAngle }) =>
      mix(
        add(shoulder, [each * (p.handX ?? 0), p.handY ?? 0, p.handZ ?? 0]),
        add(behindNeck(neck, neckAngle), [each * 0.1, 0, 0]),
        behind,
      ),
    elbowTowards: (each) => (behind ? elbowsOut(each, p.neck!) : [each, 0, -0.5]),
  })
  const [left, right] = figure.body.arms.map((each) => each.hand) as [V, V]
  return {
    ...withDumbbells(
      figure,
      p.weight ? [{ centre: mix(left, right, 0.5), along: [1, 0, 0], size: 1 }] : [],
    ),
    camH: p.camH,
    camW: p.camW,
    boxes,
  }
}
export const hang = (p: Pose) =>
  standing(p, {
    wide: 0.53,
    top: 0.34,
    boxes: [-1, 1].map((each) => ({ centre: [each * 0.56, 0.17, 0.03], size: [0.34, 0.34, 0.42] })),
  })
export const jefferson = (p: Pose) =>
  standing(p, {
    wide: 0.36,
    top: 0.3,
    boxes: [{ centre: [0, 0.15, 0.03], size: [1.05, 0.3, 0.36] }],
  })
export const pike = (p: Pose) => standing(p, { wide: 0.11, top: 0, boxes: [] })

/** One moment of a stretch: after `takes` seconds the figure is in `pose`. */
export interface Moment {
  pose: Pose
  takes: number
  /** Which step of the explanation this is, from 0. */
  step: number
}
const smooth = (t: number) => t * t * (3 - 2 * t)
/** The pose and the step at a time, going round for ever. */
export function poseAt(moments: Moment[], seconds: number): { pose: Pose; step: number } {
  const total = moments.reduce((sum, each) => sum + each.takes, 0)
  let left = ((seconds % total) + total) % total
  for (const [at, moment] of moments.entries()) {
    if (left > moment.takes) {
      left -= moment.takes
      continue
    }
    const before = moments[(at + moments.length - 1) % moments.length]!.pose
    const t = moment.takes === 0 ? 1 : smooth(left / moment.takes)
    const pose = Object.fromEntries(
      Object.entries(moment.pose).map(([key, value]) => [
        key,
        (before[key] ?? value) * (1 - t) + value * t,
      ]),
    )
    return { pose, step: moment.step }
  }
  return { pose: moments[0]!.pose, step: 0 }
}

/** Part of the way from one pose to another. */
export const blend = (from: Pose, to: Pose, t: number): Pose =>
  Object.fromEntries(
    Object.entries(to).map(([key, value]) => [key, (from[key] ?? value) * (1 - t) + value * t]),
  )
/** When the first moment of a step starts, in seconds. */
export function startOf(moments: Moment[], step: number) {
  let start = 0
  for (const each of moments) {
    if (each.step === step) return start
    start += each.takes
  }
  return 0
}
