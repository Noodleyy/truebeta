import type { ReactNode } from 'react'

/** A faint picture of what a list will hold, and a short line saying so. */
export function EmptyHint({ picture, children }: { picture: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div
        aria-hidden
        className="rounded-hold-wide border-2 border-dashed border-edge p-4 opacity-40"
      >
        {picture}
      </div>
      <p className="text-center text-muted">{children}</p>
    </div>
  )
}
