import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './Card.tsx'

/** A group behind one row that says what is in it. It starts collapsed, unless `defaultOpen`. */
export function Disclosure({
  summary,
  defaultOpen = false,
  children,
}: {
  summary: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  return (
    <Card as="details" className="group" open={defaultOpen}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-[inherit] px-4 font-bold text-muted -outline-offset-2">
        <ChevronRight aria-hidden className="size-5 shrink-0 group-open:rotate-90" />
        {summary}
      </summary>
      {children}
    </Card>
  )
}
