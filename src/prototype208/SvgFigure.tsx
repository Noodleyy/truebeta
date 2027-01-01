/* eslint-disable */
// PROTOTYPE for ticket 208, throwaway. Our own small projection of the 3D figure onto SVG.
import type { ReactNode } from 'react'
import { add, type Box, type Scene, type V } from './figure.ts'
import type { Arrow, Stretch } from './stretches.ts'

const size = { w: 320, h: 220 }

/** From metres to the picture: [x, y, depth, scale]. Larger depth is nearer. */
function camera(view: Stretch['view'], turn: number, { w, h } = size) {
  const a = (turn * Math.PI) / 180
  const t = (view.tilt * Math.PI) / 180
  const far = 4.2
  const middle = view.z ?? 0.15
  return ([x, y, z]: V) => {
    const side = x * Math.cos(a) - (z - middle) * Math.sin(a)
    const front = x * Math.sin(a) + (z - middle) * Math.cos(a)
    const up = y - view.height
    const depth = front * Math.cos(t) + up * Math.sin(t)
    const k = (w / view.width) * (far / (far - depth))
    return [
      w / 2 + side * k,
      h / 2 - (up * Math.cos(t) - front * Math.sin(t)) * k,
      depth,
      k,
    ] as const
  }
}
type Project = ReturnType<typeof camera>
const n = (value: number) => value.toFixed(1)

/** The outline around two circles: a limb that is thicker at one end. */
function stick([x1, y1]: readonly number[], r1: number, [x2, y2]: readonly number[], r2: number) {
  const dx = x2! - x1!
  const dy = y2! - y1!
  const d = Math.hypot(dx, dy)
  if (d <= Math.abs(r1 - r2) + 0.01) {
    const [x, y, r] = r1 > r2 ? [x1!, y1!, r1] : [x2!, y2!, r2]
    return `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`
  }
  const way = Math.atan2(dy, dx)
  const off = Math.acos((r1 - r2) / d)
  const at = (x: number, y: number, r: number, angle: number) =>
    `${n(x + r * Math.cos(angle))} ${n(y + r * Math.sin(angle))}`
  return `M${at(x1!, y1!, r1, way + off)}A${n(r1)} ${n(r1)} 0 ${off < Math.PI / 2 ? 1 : 0} 1 ${at(x1!, y1!, r1, way - off)}L${at(x2!, y2!, r2, way - off)}A${n(r2)} ${n(r2)} 0 ${off > Math.PI / 2 ? 1 : 0} 1 ${at(x2!, y2!, r2, way + off)}Z`
}

const faces: [V, [V, V, V, V], string][] = [
  [
    [0, 1, 0],
    [
      [-1, 1, -1],
      [1, 1, -1],
      [1, 1, 1],
      [-1, 1, 1],
    ],
    'fill-[color-mix(in_srgb,var(--color-edge)_35%,var(--color-card))]',
  ],
  [
    [1, 0, 0],
    [
      [1, -1, -1],
      [1, 1, -1],
      [1, 1, 1],
      [1, -1, 1],
    ],
    'fill-[color-mix(in_srgb,var(--color-edge)_62%,var(--color-card))]',
  ],
  [
    [-1, 0, 0],
    [
      [-1, -1, -1],
      [-1, 1, -1],
      [-1, 1, 1],
      [-1, -1, 1],
    ],
    'fill-[color-mix(in_srgb,var(--color-edge)_62%,var(--color-card))]',
  ],
  [
    [0, 0, 1],
    [
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
    ],
    'fill-[color-mix(in_srgb,var(--color-edge)_50%,var(--color-card))]',
  ],
  [
    [0, 0, -1],
    [
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
    ],
    'fill-[color-mix(in_srgb,var(--color-edge)_50%,var(--color-card))]',
  ],
]
const polygon = (points: V[], project: Project) =>
  points
    .map((each) =>
      project(each)
        .slice(0, 2)
        .map((v) => n(v!))
        .join(','),
    )
    .join(' ')
const corner = (box: Box, [x, y, z]: V): V =>
  add(box.centre, [(x * box.size[0]) / 2, (y * box.size[1]) / 2, (z * box.size[2]) / 2])

/** The things around the figure, and a round limb for every stick, from far to near. */
export function SvgFigure({
  scene,
  stretch,
  turn,
  flat = false,
  arrow,
  className,
}: {
  scene: Scene
  stretch: Stretch
  turn: number
  /** Thin lines without light and shade. */
  flat?: boolean
  arrow?: Arrow | undefined
  className?: string
}) {
  const project = camera(
    {
      ...stretch.view,
      height: scene.camH ?? stretch.view.height,
      width: scene.camW ?? stretch.view.width,
    },
    turn,
  )
  const facing = (normal: V) => project(normal)[2] - project([0, 0, 0])[2]
  const items: { depth: number; draw: ReactNode }[] = []
  scene.boxes.forEach((box, at) => {
    items.push({
      depth: project(box.centre)[2] - 0.12,
      draw: (
        <g key={`box${at}`} className="stroke-edge" strokeWidth="1.5" strokeLinejoin="round">
          {faces
            .filter(([normal]) => facing(normal) > 0)
            .map(([, points, fill], face) => (
              <polygon
                key={face}
                className={flat ? 'fill-card' : fill}
                points={polygon(
                  points.map((each) => corner(box, each)),
                  project,
                )}
              />
            ))}
        </g>
      ),
    })
  })
  const place = (at: V) => at.map((each) => each.toFixed(4)).join()
  /** Where two limbs of the body meet: there the edge of the one over the other is covered. */
  const meets = new Map<string, number>()
  for (const { a, b, part } of scene.limbs)
    if (part !== 'weight')
      for (const end of [a, b]) meets.set(place(end), (meets.get(place(end)) ?? 0) + 1)
  const shades = new Map<string, number[]>()
  for (const { a, b, group } of scene.limbs)
    shades.set(group, [...(shades.get(group) ?? []), (project(a)[2] + project(b)[2]) / 2])
  scene.limbs.forEach(({ a, b, ra, rb, part, group }, at) => {
    const from = project(a)
    const to = project(b)
    const depth = (from[2] + to[2]) / 2
    // What is further away is paler, so that the near leg reads as near.
    const all = shades.get(group)!
    const mean = all.reduce((sum, each) => sum + each, 0) / all.length
    const shade = Math.round(Math.max(0, Math.min(34, (0.16 - mean) * 70)))
    const colour =
      part === 'stretched'
        ? 'var(--color-trio-1-line)'
        : part === 'weight'
          ? 'var(--color-edge)'
          : 'var(--color-text)'
    const paint = `color-mix(in srgb, ${colour} ${100 - shade}%, var(--color-card))`
    if (flat && part !== 'weight') {
      const d = `M${n(from[0])} ${n(from[1])}L${n(to[0])} ${n(to[1])}`
      items.push({
        depth,
        draw: (
          <g key={`limb${at}`} strokeLinecap="round">
            <path d={d} className="stroke-surface" strokeWidth="15" strokeLinecap="butt" />
            <path d={d} style={{ stroke: paint }} strokeWidth="9" />
          </g>
        ),
      })
      return
    }
    items.push({
      depth: depth + (part === 'weight' ? 0.03 : 0),
      draw: (
        <g key={`limb${at}`} style={{ fill: paint }}>
          <path
            d={stick(from, ra * from[3], to, rb * to[3])}
            className="stroke-card"
            strokeWidth="2"
            paintOrder="stroke"
          />
          {part !== 'weight' &&
            (
              [
                [a, from, ra],
                [b, to, rb],
              ] as const
            ).map(
              ([end, [x, y, , k], r], which) =>
                meets.get(place(end))! > 1 && (
                  <circle key={which} cx={n(x)} cy={n(y)} r={n(r * k + 1.2)} />
                ),
            )}
        </g>
      ),
    })
  })
  const head = project(scene.head.centre)
  items.push({
    depth: head[2],
    draw: (
      <circle
        key="head"
        cx={n(head[0])}
        cy={n(head[1])}
        r={n(scene.head.r * head[3])}
        className={flat ? 'fill-card stroke-text' : 'fill-text stroke-card'}
        strokeWidth={flat ? 8 : 2}
      />
    ),
  })
  items.sort((a, b) => a.depth - b.depth)
  const wall = scene.wall
  const floor: V[] =
    wall === undefined
      ? [
          [-0.72, 0, -0.45],
          [0.72, 0, -0.45],
          [0.72, 0, 0.85],
          [-0.72, 0, 0.85],
        ]
      : [
          [-0.72, 0, wall],
          [0.72, 0, wall],
          [0.72, 0, 0.6],
          [-0.72, 0, 0.6],
        ]
  return (
    <svg viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden className={className}>
      <polygon
        points={polygon(floor, project)}
        className={flat ? 'fill-none stroke-edge' : 'fill-fill stroke-fill'}
        strokeWidth={flat ? 1.5 : 10}
        strokeLinejoin="round"
      />
      {wall !== undefined && (
        <polygon
          points={polygon(
            [
              [-0.72, 0, wall],
              [0.72, 0, wall],
              [0.72, 0.98, wall],
              [-0.72, 0.98, wall],
            ],
            project,
          )}
          className={
            flat || facing([0, 0, 1]) < 0
              ? 'fill-none stroke-edge'
              : 'fill-[color-mix(in_srgb,var(--color-edge)_22%,var(--color-card))] stroke-none'
          }
          strokeWidth="1.5"
        />
      )}
      {items.map((each) => each.draw)}
      {arrow && <ArrowMark points={arrow.map((each) => project(each))} />}
    </svg>
  )
}

function ArrowMark({ points }: { points: (readonly number[])[] }) {
  const [[x1, y1], [x2, y2], [x3, y3]] = points as [
    [number, number],
    [number, number],
    [number, number],
  ]
  const way = Math.atan2(y3 - y2, x3 - x2)
  const wing = (off: number) =>
    `${n(x3 - 17 * Math.cos(way + off))} ${n(y3 - 17 * Math.sin(way + off))}`
  return (
    <path
      d={`M${n(x1)} ${n(y1)}Q${n(x2)} ${n(y2)} ${n(x3)} ${n(y3)}M${wing(0.6)}L${n(x3)} ${n(y3)}L${wing(-0.6)}`}
      className="fill-none stroke-trio-3-line"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}
