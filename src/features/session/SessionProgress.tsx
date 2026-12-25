import { clsx } from 'clsx'
import { trioColour } from './trioColour.ts'

/** The Exercises of the Session as holds: a ring marks the one on screen, later ones are paler. */
export function SessionProgress({ index: current, total }: { index: number; total: number }) {
  return (
    <div
      role="img"
      aria-label={`Exercise ${current + 1} of ${total}`}
      className="flex flex-wrap justify-center gap-4 py-1"
    >
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          data-trio={trioColour(index)}
          className={clsx(
            'size-6 rounded-hold',
            index <= current ? 'border-2 border-trio-line bg-trio' : 'bg-trio/35',
            index === current && 'ring-2 ring-trio-line ring-offset-3 ring-offset-surface',
          )}
        />
      ))}
    </div>
  )
}
