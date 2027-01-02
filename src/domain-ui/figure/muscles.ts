// Where the muscles run and how big they are.
//
// Hips and legs: where each one is attached, and its volume (largest force / 60 N per cm2 x fibre
// length), are from the OpenSim model Rajagopal2016 (MIT, public/licences.txt):
// https://github.com/opensim-org/opensim-models/tree/master/Models/Rajagopal
// Which part is belly and which is tendon follows descriptions in anatomy references, by eye. So do
// the buttocks, the back and the shoulders, which are not taken from that model.
import { Vector3 } from 'three'
import { plus, through, type Anatomy } from './glass.ts'
import type { Zone } from './levels.ts'
import { along } from './tube.ts'

export const rows = 22
export interface Muscle {
  zone: Zone
  middle: Vector3[]
  /** From the middle to an edge, in each row. */
  half: Vector3[]
  /** 0 is tendon, 1 is the thickest part. */
  belly: number[]
  /** In cm3, or else how thick it is, in metres. */
  volume?: number
  thick?: number
}
type Stops = readonly (readonly [number, number])[]
type Size = { volume: number } | { thick: number }
const X = new Vector3(1, 0, 0)
const belliesOf = (stops: Stops) =>
  Array.from({ length: rows }, (_, at) => along(stops, at / (rows - 1)))

/** A long muscle: `wide` metres from edge to edge, in the direction `side`. */
function strand(
  zone: Zone,
  points: Vector3[],
  side: Vector3,
  wide: number,
  stops: Stops,
  size: Size,
): Muscle {
  const middle = through(points, rows)
  const belly = belliesOf(stops)
  const half = middle.map((_, at) => {
    const way = middle[Math.min(rows - 1, at + 1)]!.clone()
      .sub(middle[Math.max(0, at - 1)]!)
      .normalize()
    return plus(side, [way, -side.dot(way)])
      .normalize()
      .multiplyScalar(Math.max(0.0035, (wide / 2) * belly[at]! ** 0.7))
  })
  return { zone, middle, half, belly, ...size }
}
/** A fan or a sheet, between two edges. */
function sheet(zone: Zone, one: Vector3[], other: Vector3[], stops: Stops, size: Size): Muscle {
  const a = through(one, rows)
  const b = through(other, rows)
  return {
    zone,
    middle: a.map((each, at) => each.clone().lerp(b[at]!, 0.5)),
    half: a.map((each, at) => b[at]!.clone().sub(each).multiplyScalar(0.5)),
    belly: belliesOf(stops),
    ...size,
  }
}

const fleshy: Stops = [
  [0, 0.25],
  [0.3, 1],
  [0.7, 0.8],
  [1, 0.12],
]

export function musclesOf({ spine, pelvis, chest, legs, arms }: Anatomy): Muscle[] {
  return [
    ...legs.flatMap(({ side, hip, knee, kneecap, way, calf, inside, shinFront }) => {
      const thigh = knee.distanceTo(hip)
      /** From the middle of the hip joint, in metres: to the front, up, and from the body's middle. */
      const bone = (front: number, up: number, out: number) =>
        plus(hip, [pelvis.front, front], [pelvis.up, up], [X, side * (out * 1.23 - 0.095)])
      /** On the thigh bone: how far down from 0 to 1, to the front, and to the inside. */
      const femur = (down: number, front: number, inner: number) =>
        plus(hip, [way, down * thigh], [kneecap, front], [inside, inner])
      const tibia = (down: number, front: number, inner: number) =>
        plus(knee, [calf, down], [shinFront, front], [inside, inner])
      const list: Muscle[] = [
        // The inside. Three fans from the pubic bone to the back of the thigh bone.
        sheet(
          'inner',
          [bone(0.05, -0.006, 0.014), femur(0.3, 0.004, -0.008)],
          [bone(0.045, -0.018, 0.02), femur(0.66, 0.002, -0.008)],
          fleshy,
          { volume: 165 },
        ),
        sheet(
          'inner',
          [bone(0.036, -0.014, 0.016), femur(0.14, -0.008, -0.014)],
          [bone(0.03, -0.028, 0.016), femur(0.34, -0.004, -0.012)],
          fleshy,
          { volume: 107 },
        ),
        sheet(
          'inner',
          [bone(0.022, -0.032, 0.015), femur(0.19, -0.016, -0.018)],
          [bone(-0.032, -0.053, 0.041), femur(0.72, -0.006, -0.01)],
          fleshy,
          { volume: 419 },
        ),
        strand(
          'inner',
          [bone(-0.034, -0.052, 0.042), femur(0.5, -0.024, 0.026), femur(0.95, 0.005, 0.033)],
          kneecap,
          0.042,
          [
            [0, 0.35],
            [0.3, 1],
            [0.6, 0.6],
            [0.78, 0.1],
            [1, 0.05],
          ],
          { volume: 155 },
        ),
        // The back. All three from the sitting bone.
        strand(
          'back',
          [
            bone(-0.048, -0.041, 0.059),
            femur(0.5, -0.045, -0.02),
            femur(0.93, -0.036, -0.032),
            tibia(0.045, -0.029, -0.03),
          ],
          inside,
          0.044,
          [
            [0, 0.08],
            [0.1, 0.2],
            [0.42, 1],
            [0.7, 0.55],
            [0.86, 0.1],
            [1, 0.05],
          ],
          { volume: 214 },
        ),
        strand(
          'back',
          [
            bone(-0.043, -0.036, 0.061),
            femur(0.55, -0.036, 0.02),
            femur(0.95, -0.034, 0.022),
            tibia(0.042, -0.029, 0.02),
          ],
          inside,
          0.054,
          [
            [0, 0.05],
            [0.25, 0.12],
            [0.6, 1],
            [0.82, 0.6],
            [0.94, 0.1],
            [1, 0.05],
          ],
          { volume: 253 },
        ),
        strand(
          'back',
          [
            bone(-0.048, -0.047, 0.051),
            femur(0.45, -0.056, 0.012),
            femur(0.93, -0.044, 0.03),
            tibia(0.051, -0.026, 0.03),
            tibia(0.077, 0.004, 0.018),
          ],
          inside,
          0.036,
          [
            [0, 0.3],
            [0.22, 1],
            [0.38, 0.8],
            [0.52, 0.12],
            [1, 0.05],
          ],
          { volume: 190 },
        ),
        // The buttock: from the back of the pelvis to the upper back of the thigh bone. By eye.
        sheet(
          'seat',
          [bone(-0.06, 0.075, 0.07), femur(0.06, -0.04, -0.035), femur(0.24, -0.03, -0.028)],
          [bone(-0.078, -0.02, 0.012), femur(0.14, -0.058, -0.012), femur(0.3, -0.026, -0.026)],
          fleshy,
          { thick: 0.03 },
        ),
        // The front of the hip: from the low back, from the hip bone, and over the thigh.
        strand(
          'hips',
          [
            bone(-0.005, 0.17, 0.03),
            bone(0.01, 0.085, 0.048),
            bone(0.035, 0.013, 0.066),
            femur(0.125, -0.014, 0.004),
          ],
          X,
          0.036,
          [
            [0, 0.3],
            [0.35, 1],
            [0.7, 0.8],
            [1, 0.12],
          ],
          { volume: 278 },
        ),
        sheet(
          'hips',
          [bone(0.012, 0.1, 0.112), bone(0.045, 0.02, 0.084), femur(0.16, -0.01, -0.016)],
          [bone(-0.03, 0.085, 0.056), bone(0.036, 0.02, 0.068), femur(0.145, -0.012, -0.004)],
          [
            [0, 0.3],
            [0.3, 1],
            [0.7, 0.7],
            [1, 0.2],
          ],
          { volume: 182 },
        ),
        strand(
          'hips',
          [
            bone(0.032, 0.039, 0.093),
            femur(0.22, 0.05, -0.012),
            femur(0.55, 0.05, -0.006),
            femur(0.98, 0.045, 0),
          ],
          inside,
          0.044,
          [
            [0, 0.08],
            [0.12, 0.35],
            [0.42, 1],
            [0.7, 0.55],
            [0.86, 0.12],
            [1, 0.1],
          ],
          { volume: 278 },
        ),
      ]
      // A strap past the knee, so a bent knee leaves it slack.
      if (way.dot(calf) > 0.3)
        list.push(
          strand(
            'inner',
            [
              bone(0.009, -0.051, 0.02),
              femur(0.5, 0.004, 0.048),
              femur(0.95, -0.022, 0.04),
              tibia(0.048, -0.018, 0.032),
              tibia(0.07, 0.002, 0.018),
            ],
            kneecap,
            0.034,
            [
              [0, 0.7],
              [0.25, 1],
              [0.55, 0.6],
              [0.75, 0.12],
              [1, 0.05],
            ],
            { volume: 107 },
          ),
        )
      return list
    }),
    // The long columns beside the spine: thick at the low back, thinner upwards.
    ...[-1, 1].map((side) => {
      const back = [0, 1, 2, 3, 4].map((at) => {
        const way = spine[Math.min(5, at + 1)]!.clone()
          .sub(spine[Math.max(0, at - 1)]!)
          .normalize()
        const behind = new Vector3().crossVectors(way, X)
        return plus(
          spine[at]!,
          [behind, [0.07, 0.06, 0.07, 0.05, 0.03][at]!],
          [X, side * [0.018, 0.032, 0.034, 0.026, 0.016][at]!],
        )
      })
      return strand(
        'spine',
        back,
        X,
        0.056,
        [
          [0, 0.12],
          [0.22, 1],
          [0.45, 0.75],
          [0.75, 0.45],
          [1, 0.15],
        ],
        { thick: 0.019 },
      )
    }),
    ...arms.flatMap(({ side, shoulder, elbow }) => {
      const arm = elbow.clone().sub(shoulder).normalize()
      const out = X.clone().multiplyScalar(side)
      const end = plus(shoulder.clone().lerp(elbow, 0.48), [
        plus(out, [arm, -out.dot(arm)]).normalize(),
        0.018,
      ])
      /** A third of the shoulder cap: from the collar bone, the tip, or the shoulder blade. */
      const third = (front: number, outwards: number, up: number) => {
        const from = plus(shoulder, [chest.front, front], [out, outwards], [chest.up, up])
        const over = plus(from, [shoulder, -1])
        over.addScaledVector(arm, -over.dot(arm)).normalize()
        return strand(
          'shoulders',
          [from, plus(shoulder, [over, 0.036], [arm, 0.045]), end],
          plus(arm).cross(over),
          0.046,
          [
            [0, 0.35],
            [0.4, 1],
            [0.75, 0.6],
            [1, 0.1],
          ],
          { thick: 0.012 },
        )
      }
      const blade = plus(shoulder, [out, -0.06], [chest.front, -0.045], [chest.up, 0.012])
      const low = spine[1]!.clone().lerp(spine[2]!, 0.3)
      return [
        third(0.034, -0.03, 0.026),
        third(0, 0.012, 0.036),
        third(-0.036, -0.03, 0.022),
        // The low part of the trapezius: it does the most when the arms go up lying down.
        sheet(
          'shoulders',
          [plus(spine[3]!, [chest.front, -0.062], [chest.up, -0.03], [out, 0.006]), blade],
          [plus(low, [chest.front, -0.085], [out, 0.006]), plus(blade, [chest.up, -0.014])],
          [
            [0, 0.5],
            [0.5, 1],
            [1, 0.3],
          ],
          { thick: 0.007 },
        ),
      ]
    }),
  ]
}
