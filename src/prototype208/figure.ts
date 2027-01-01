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

/** `legs` are the parts that are stretched, and get the colour. */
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
export interface Scene {
  limbs: Limb[]
  head: { centre: V; r: number }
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
  hand: (side: number, at: { shoulder: V; knee: V; head: V; headAngle: number }) => V
  elbowTowards: (side: number) => V
}
function person(joints: Joints) {
  const limbs: Limb[] = []
  let group = 'torso'
  const limb = (a: V, b: V, ra: number, rb: number, part: Part = 'body') =>
    limbs.push({ a, b, ra, rb, part, group })
  const points: V[] = [joints.pelvis]
  const lengths = [0.17, 0.17, 0.17, 0.1, 0.11]
  joints.spine.forEach((angle, at) => {
    const way: V = [0, Math.cos(rad(angle)), Math.sin(rad(angle))]
    points.push(add(points[at]!, mul(way, lengths[at]!)))
  })
  const [low, waist, chest, top, neck, head] = points as [V, V, V, V, V, V]
  limb(low, waist, 0.088, 0.078)
  limb(waist, chest, 0.078, 0.088)
  limb(chest, top, 0.088, 0.06)
  limb(top, neck, 0.045, 0.04)
  const hands: V[] = []
  const knees: V[] = []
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
    knees.push(knee)
    limb(hip, knee, 0.076, 0.052, 'stretched')
    limb(knee, ankle, 0.05, 0.036)
    limb(ankle, add(ankle, mul(unit(joints.toes(side)), 0.15)), 0.036, 0.028, 'foot')
    const shoulder = add(top, [side * 0.165, 0, 0])
    group = 'torso'
    limb(top, shoulder, 0.055, 0.05)
    group = `arm${side}`
    const { joint: elbow, end: hand } = bend(
      shoulder,
      joints.hand(side, { shoulder, knee, head, headAngle: joints.spine[4] }),
      upperArm,
      forearm,
      joints.elbowTowards(side),
    )
    limb(shoulder, elbow, 0.045, 0.036)
    limb(elbow, hand, 0.035, 0.032)
    hands.push(hand)
  }
  return { limbs, head: { centre: head, r: 0.105 }, hands, knees }
}

/** A dumbbell around `centre`, lying along `way`. */
function dumbbell(centre: V, way: V, size = 1): Limb[] {
  const along = unit(way)
  const end = (from: number, to: number): Limb => ({
    a: add(centre, mul(along, from * size)),
    b: add(centre, mul(along, to * size)),
    ra: 0.055 * size,
    rb: 0.055 * size,
    part: 'weight',
    group: 'weight',
  })
  return [
    {
      a: add(centre, mul(along, -0.1 * size)),
      b: add(centre, mul(along, 0.1 * size)),
      ra: 0.018,
      rb: 0.018,
      part: 'weight',
      group: 'weight',
    },
    end(-0.12, -0.085),
    end(0.085, 0.12),
  ]
}

export function goodMorning(p: Pose): Scene {
  const spread = rad(46)
  const { limbs, head, hands } = person({
    pelvis: [0, 0.095, 0],
    spine: [p.s1!, p.s2!, p.s3!, p.neck!, p.head!],
    ankle: (side, hip) => [hip[0] + side * Math.sin(spread) * 0.84, 0.05, Math.cos(spread) * 0.84],
    kneeTowards: () => [0, 1, 0],
    toes: (side) => [side * 0.25, 1, 0.1],
    hand: (side, { head: at, headAngle }) => {
      const back: V = [0, Math.sin(rad(headAngle)), -Math.cos(rad(headAngle))]
      const down: V = [0, -Math.cos(rad(headAngle)), -Math.sin(rad(headAngle))]
      return add(at, add([side * 0.09, 0, 0], add(mul(back, 0.13), mul(down, 0.06))))
    },
    elbowTowards: (side) => [side, 0, 0.25],
  })
  const between = mix(hands[0]!, hands[1]!, 0.5)
  return { limbs: [...limbs, ...dumbbell(between, [1, 0, 0])], head, boxes: [] }
}

export function tailor(p: Pose): Scene {
  const up = rad(p.knees!)
  const { limbs, head, knees } = person({
    pelvis: [0, 0.095, 0],
    spine: [0, 0, 0, 6, 4],
    ankle: (side) => [side * 0.04, 0.05, 0.3],
    kneeTowards: (side) => [side * Math.cos(up), Math.sin(up), 0.1],
    toes: () => [0, 0.15, 1],
    hand: (side, { knee }) => add(knee, [-side * 0.05, 0.07 + 0.14 * p.weight!, -0.03]),
    elbowTowards: (side) => [side, 0, -0.15],
  })
  const weights =
    p.weight! > 0.5
      ? knees.flatMap((knee, at) =>
          dumbbell(add(knee, [at ? -0.05 : 0.05, 0.15, -0.03]), [0, 1, 0], 0.9),
        )
      : []
  return { limbs: [...limbs, ...weights], head, boxes: [], wall: -0.12 }
}

export function hang(p: Pose): Scene {
  const top = 0.34
  const wide = 0.53
  const foot = top + 0.045
  const side = wide - 0.095
  const pelvisY = foot + 0.01 + Math.sqrt(0.838 ** 2 - side ** 2 - p.back! ** 2)
  const { limbs, head, hands } = person({
    pelvis: [0, pelvisY, -p.back!],
    spine: [p.s1!, p.s2!, p.s3!, p.neck!, p.head!],
    ankle: (each) => [each * wide, foot, 0],
    kneeTowards: () => [0, 0, 1],
    toes: (each) => [each * 0.45, -0.1, 1],
    hand: (each, { shoulder }) => add(shoulder, [each * p.handX!, p.handY!, p.handZ!]),
    elbowTowards: (each) => [each, 0, -0.5],
  })
  const weight = dumbbell(mix(hands[0]!, hands[1]!, 0.5), [1, 0, 0])
  return {
    limbs: p.weight! > 0.5 ? [...limbs, ...weight] : limbs,
    camH: p.camH,
    camW: p.camW,
    head,
    boxes: [-1, 1].map((each) => ({
      centre: [each * (wide + 0.03), top / 2, 0.03],
      size: [0.34, top, 0.42],
    })),
  }
}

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
