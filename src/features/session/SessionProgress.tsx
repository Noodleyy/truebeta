import { clsx } from 'clsx'

/** The Exercises of the Session as segments, filled up to the one on screen. */
export function SessionProgress({ index: current, total }: { index: number; total: number }) {
  return (
    <div role="img" aria-label={`Exercise ${current + 1} of ${total}`} className="flex gap-1">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={clsx(
            'flex-1 rounded-full border-t-8',
            index <= current ? 'border-routine-line' : 'border-fill',
          )}
        />
      ))}
    </div>
  )
}
