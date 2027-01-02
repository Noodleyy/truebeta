import { clsx } from 'clsx'
import { Check } from 'lucide-react'
import { touchPoints, type TouchPoint } from '../../data/measurements.ts'
import { capitalize } from '../../ui/capitalize.ts'

/** All five, ticked or not: by a check mark, not by colour alone. */
export function TouchRow({ ticked }: { ticked: TouchPoint[] }) {
  return (
    <ul aria-label="On the floor" className="flex flex-wrap gap-1.5 text-sm">
      {touchPoints.map((each) => {
        const on = ticked.includes(each)
        return (
          <li
            key={each}
            className={clsx(
              'flex items-center gap-1 rounded-hold-wide border px-2 py-0.5',
              on ? 'border-accent bg-accent font-bold text-on-accent' : 'border-edge text-muted',
            )}
          >
            {on && <Check aria-hidden className="size-4" strokeWidth={3} />}
            {capitalize(each)}
            <span className="sr-only">{on ? ' touches' : ' does not touch'}</span>
          </li>
        )
      })}
    </ul>
  )
}
