import { routineColours } from '../../data/routineLook.ts'

/** Where each hold falls, and how late it starts. */
const holds = [
  { left: '8%', delay: '0s' },
  { left: '24%', delay: '0.3s' },
  { left: '39%', delay: '0.1s' },
  { left: '55%', delay: '0.45s' },
  { left: '70%', delay: '0.2s' },
  { left: '86%', delay: '0.35s' },
]

/**
 * Climbing holds in the Routine colours that drop over the screen once. Only decoration: it is
 * hidden from a screen reader, lets every tap through, and is not there with reduced motion.
 */
export function FallingHolds() {
  return (
    <div
      aria-hidden
      data-testid="falling-holds"
      className="pointer-events-none fixed inset-0 overflow-hidden motion-reduce:hidden"
    >
      {holds.map(({ left, delay }, index) => (
        <span
          key={left}
          data-routine-colour={routineColours[index]}
          className="absolute top-0 size-5 animate-fall rounded-hold routine-shape"
          style={{ left, animationDelay: delay }}
        />
      ))}
    </div>
  )
}
