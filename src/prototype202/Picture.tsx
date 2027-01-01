// PROTOTYPE for ticket 202, throwaway. One measurement as a picture, and several as a fan.
import { clsx } from 'clsx'
import type { CSSProperties, ReactNode } from 'react'
import { floorSlant, pancakeAngle, WIDTH, type Point } from '../prototype194/geometry.ts'
import { useInks, type Ink } from '../prototype194/ink.ts'
import { date, degrees, type Measurement } from './store.ts'

export const slantOf = ({ points }: Measurement) =>
  points?.floorLeft && points.floorRight ? floorSlant('line', points, 0) : 0

const inkStyle = ({ core, edge }: Ink) => ({ '--ink': core, '--edge': edge }) as CSSProperties
const quietInk: Ink = { core: 'var(--color-text)', edge: 'var(--color-card)' }
const bodyInk: Ink = { core: 'var(--color-accent)', edge: 'var(--color-card)' }

function Stroke({ d, width, dash }: { d: string; width: number; dash?: string }) {
  const shared = {
    d,
    fill: 'none',
    strokeLinecap: 'round' as const,
    vectorEffect: 'non-scaling-stroke' as const,
    strokeDasharray: dash,
  }
  return (
    <>
      <path {...shared} stroke="var(--edge)" strokeOpacity={0.75} strokeWidth={width + 3} />
      <path {...shared} stroke="var(--ink)" strokeWidth={width} />
    </>
  )
}

function Lines({
  hip,
  shoulder,
  slant,
  body,
  floor,
}: {
  hip: Point
  shoulder: Point
  slant: number
  body: Ink
  floor: Ink | undefined
}) {
  const f = (slant * Math.PI) / 180
  const [x, y] = [Math.cos(f) * 2000, Math.sin(f) * 2000]
  return (
    <>
      {floor && (
        <g style={inkStyle(floor)}>
          <Stroke
            d={`M${hip.x - x} ${hip.y - y}L${hip.x + x} ${hip.y + y}`}
            width={1.5}
            dash="7 8"
          />
        </g>
      )}
      <g style={inkStyle(body)}>
        <Stroke d={`M${hip.x} ${hip.y}L${shoulder.x} ${shoulder.y}`} width={3} />
      </g>
    </>
  )
}

const boxOf = (m: Measurement) => WIDTH * (m.photo?.ratio ?? m.ratio ?? 0.75)
const label = (m: Measurement) =>
  `${m.photo ? 'Photo' : 'Drawing'} of ${date(m)}${m.angle === undefined ? '' : `, ${degrees(m.angle)}`}`

/** The photo with its line, or what is left of it. */
export function Picture({
  measurement: m,
  lines = true,
  className,
  hidden = false,
  small = false,
}: {
  measurement: Measurement
  lines?: boolean
  className?: string
  /** Beside words that say the same. */
  hidden?: boolean
  /** Without the floor line, which is a mess at that size. */
  small?: boolean
}) {
  const named = hidden ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label(m) }
  const box = clsx('block w-full overflow-hidden bg-fill', className)
  if (m.photo)
    return (
      <svg {...named} viewBox={`0 0 ${WIDTH} ${boxOf(m)}`} className={box}>
        <image href={m.photo.urls[1600]} width={WIDTH} height={boxOf(m)} />
        {lines && m.points?.hip && m.points.shoulder && (
          <PhotoLines measurement={m} small={small} />
        )}
      </svg>
    )
  if (m.angle !== undefined)
    return (
      <div {...named} className={clsx('flex items-end justify-center p-2', box)}>
        <Fan measurements={[m]} labels={false} className="max-h-60" />
      </div>
    )
  return (
    <div {...named} className={clsx('flex items-center justify-center p-2 text-muted', box)}>
      –
    </div>
  )
}
function PhotoLines({ measurement: m, small }: { measurement: Measurement; small: boolean }) {
  'use no memo'
  const slant = slantOf(m)
  const inks = useInks(m.photo!.pixels, m.points!, 'level', slant)
  return (
    <Lines
      hip={m.points!.hip!}
      shoulder={m.points!.shoulder!}
      slant={slant}
      body={inks.body}
      floor={small ? undefined : inks.floor}
    />
  )
}

/** Where the hip of both is when two photos lie over each other. */
const anchor = { x: 400, y: 560 }
/** Turned level, facing right, with the hip in the same place. */
const aligned = (m: Measurement) =>
  `translate(${anchor.x} ${anchor.y}) scale(${m.facing === 'left' ? -1 : 1} 1) rotate(${-slantOf(m)}) translate(${-m.points!.hip!.x} ${-m.points!.hip!.y})`

/** Two photos over each other. `how` says how the newer one covers the older. */
export function Over({
  older,
  newer,
  lines,
  how,
  amount,
}: {
  older: Measurement
  newer: Measurement
  lines: boolean
  how: 'fade' | 'wipe'
  /** 0 is only the older one, 100 only the newer. */
  amount: number
}) {
  const image = (m: Measurement) =>
    m.photo && (
      <g transform={aligned(m)}>
        <image href={m.photo.urls[1600]} width={WIDTH} height={boxOf(m)} />
      </g>
    )
  const ray = (m: Measurement, ink: Ink, dash?: string) => {
    const { hip, shoulder } = m.points!
    const length = Math.hypot(shoulder!.x - hip!.x, shoulder!.y - hip!.y)
    const a = (pancakeAngle(hip!, shoulder!, slantOf(m), m.facing ?? 'right') * Math.PI) / 180
    return (
      <g style={inkStyle(ink)}>
        <Stroke
          d={`M${anchor.x} ${anchor.y}l${Math.cos(a) * length} ${-Math.sin(a) * length}`}
          width={3}
          {...(dash && { dash })}
        />
      </g>
    )
  }
  const paper = 'var(--color-surface)'
  return (
    <svg
      role="img"
      aria-label={`${label(newer)}, over ${label(older)}`}
      viewBox={`0 0 ${WIDTH} 750`}
      className="block w-full rounded-hold-wide bg-fill"
    >
      <clipPath id="wipe-202">
        <rect x={WIDTH - amount * (WIDTH / 100)} width={WIDTH} height={750} />
      </clipPath>
      {image(older)}
      {how === 'fade' ? (
        <g opacity={amount / 100}>{image(newer)}</g>
      ) : (
        <>
          <g clipPath="url(#wipe-202)">{image(newer)}</g>
          <g style={inkStyle(quietInk)}>
            <Stroke d={`M${WIDTH - amount * (WIDTH / 100)} 0V750`} width={2} />
          </g>
        </>
      )}
      {lines && (
        <>
          <g style={inkStyle(quietInk)}>
            <Stroke d={`M0 ${anchor.y}H${WIDTH}`} width={1.5} dash="7 8" />
          </g>
          {ray(older, { core: 'var(--color-trio-1-fill)', edge: paper }, '2 9')}
          {ray(newer, { core: 'var(--color-trio-3-fill)', edge: paper })}
        </>
      )}
    </svg>
  )
}

/** The body as a line for each measurement, from upright down to the floor. */
export function Fan({
  measurements,
  labels = true,
  className,
  children,
}: {
  /** Newest first. */
  measurements: Measurement[]
  labels?: boolean
  className?: string
  children?: ReactNode
}) {
  const all = measurements.filter(({ angle }) => angle !== undefined)
  const shown = all.toReversed()
  const reach = 100
  const hip = { x: 34, y: 112 }
  const at = (angle: number, length: number) => ({
    x: hip.x + Math.cos((angle * Math.PI) / 180) * length,
    y: hip.y - Math.sin((angle * Math.PI) / 180) * length,
  })
  return (
    <svg
      aria-hidden
      viewBox={labels ? '0 -6 200 128' : '0 -6 160 128'}
      className={clsx('block w-full', className)}
    >
      <g style={inkStyle(quietInk)} fill="none" strokeLinecap="round">
        <path d="M4 119H156" stroke="var(--color-edge)" strokeWidth={2} />
        <path
          d={`M${hip.x} ${hip.y}H130l4 -9`}
          stroke="var(--color-muted)"
          strokeWidth={7}
          strokeLinejoin="round"
        />
      </g>
      {shown.map((m, index) => {
        const newest = index === shown.length - 1
        const first = index === 0
        const end = at(m.angle!, reach * 0.74)
        const head = at(m.angle!, reach * 0.9)
        const word = at(m.angle!, reach * 1.07)
        const faint = newest ? 1 : 0.25 + (0.35 * index) / Math.max(1, shown.length - 1)
        return (
          <g key={m.id}>
            <g opacity={faint} style={inkStyle(bodyInk)}>
              <path
                d={`M${hip.x} ${hip.y}L${end.x} ${end.y}`}
                stroke="var(--color-accent)"
                strokeWidth={newest ? 8 : 3}
                strokeLinecap="round"
              />
              <circle
                cx={head.x}
                cy={head.y}
                r={newest ? 8 : 4}
                fill={newest ? 'var(--color-accent)' : 'none'}
                stroke="var(--color-accent)"
                strokeWidth={2}
              />
            </g>
            {labels && (newest || first) && (
              <text
                x={word.x + 3}
                y={word.y + (newest && !first ? 6 : 4)}
                className={newest ? 'fill-text font-bold' : 'fill-muted'}
                fontSize={newest ? 15 : 10}
              >
                {degrees(m.angle!)}
              </text>
            )}
          </g>
        )
      })}
      {children}
    </svg>
  )
}
