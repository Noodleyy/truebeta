import { clsx } from 'clsx'

/** A word beside the name of something, about what it is. */
export function Tag({ filled = false, children }: { filled?: boolean; children: string }) {
  return (
    <span
      className={clsx(
        'shrink-0 rounded-hold-wide px-2 py-0.5 text-sm font-bold',
        filled ? 'bg-fill' : 'border border-edge',
      )}
    >
      {children}
    </span>
  )
}
