import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './Card.tsx'

/** A group that starts collapsed, behind one row that says what is in it. */
export function Disclosure({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <Card as="details" className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-[inherit] px-4 font-bold text-muted -outline-offset-2">
        <ChevronRight aria-hidden className="size-5 shrink-0 group-open:rotate-90" />
        {summary}
      </summary>
      {children}
    </Card>
  )
}
