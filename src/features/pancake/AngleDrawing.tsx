import { clsx } from 'clsx'
import { describeAngle } from '../../domain-ui/describeMeasurement.ts'

/** Where the hip is drawn, and the lengths of the body and of the head's place. */
const hip = { x: 0, y: 0 }
const body = 74
const toHead = 90
const legs = 100

/** The floor, the legs and the upper body at the angle, seen from the side. */
export function AngleDrawing({
  angle,
  hidden = false,
  className,
}: {
  angle: number
  /** Beside words that say the same. */
  hidden?: boolean
  className?: string
}) {
  const radians = (angle * Math.PI) / 180
  const at = (length: number) => ({
    x: hip.x + Math.cos(radians) * length,
    y: hip.y - Math.sin(radians) * length,
  })
  const shoulder = at(body)
  const head = at(toHead)
  // Wide enough for a body that leans back, and deep enough for one below the floor.
  const left = Math.min(-20, head.x - 10)
  const right = legs + 30
  const top = -toHead - 10
  const bottom = Math.max(12, head.y + 10)
  return (
    <svg
      {...(hidden
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': `Drawing of an angle of ${describeAngle(angle)}` })}
      viewBox={`${left} ${top} ${right - left} ${bottom - top}`}
      className={clsx('block', className)}
      fill="none"
      strokeLinecap="round"
    >
      <path d={`M${left + 4} 7H${right - 4}`} className="stroke-edge" strokeWidth={2} />
      <path
        d={`M${hip.x} ${hip.y}H${legs}l4 -9`}
        className="stroke-muted"
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <path
        d={`M${hip.x} ${hip.y}L${shoulder.x} ${shoulder.y}`}
        className="stroke-accent"
        strokeWidth={8}
      />
      <circle cx={head.x} cy={head.y} r={8} className="fill-accent" />
    </svg>
  )
}
