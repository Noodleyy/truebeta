import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** A short line of text with an icon that goes with it. */
export function StatusLine({ Icon, children }: { Icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2">
      <Icon aria-hidden className="size-6 shrink-0" />
      <p>{children}</p>
    </div>
  )
}
