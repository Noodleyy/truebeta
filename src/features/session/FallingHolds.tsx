import { clsx } from 'clsx'
import type { RoutineColour } from '../../data/routineLook.ts'

/**
 * Each hold's Routine colour, where it falls and how late it starts: not before 0.3 s, when the
 * summary has slid in.
 */
const holds: { colour: RoutineColour; place: string }[] = [
  { colour: 1, place: 'left-[8%] [animation-delay:0.3s]' },
  { colour: 2, place: 'left-[24%] [animation-delay:0.6s]' },
  { colour: 3, place: 'left-[39%] [animation-delay:0.4s]' },
  { colour: 4, place: 'left-[55%] [animation-delay:0.75s]' },
  { colour: 5, place: 'left-[70%] [animation-delay:0.5s]' },
  { colour: 6, place: 'left-[86%] [animation-delay:0.65s]' },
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
      {holds.map(({ colour, place }) => (
        <span
          key={colour}
          data-routine-colour={colour}
          // Lumpier than `rounded-hold`: at this size that one reads as a dot.
          className={clsx(
            'absolute top-0 h-5 w-6 animate-fall rounded-[62%_38%_45%_55%/42%_60%_40%_58%] routine-shape',
            place,
          )}
        />
      ))}
    </div>
  )
}
