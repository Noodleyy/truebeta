import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

/** A group that starts collapsed, behind one row with its name. */
export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 font-bold text-muted -outline-offset-2">
        <ChevronRight aria-hidden className="size-5 group-open:rotate-90" />
        {summary}
      </summary>
      {children}
    </details>
  )
}
