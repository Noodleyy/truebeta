import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './Card.tsx'

/** A group that starts collapsed unless asked otherwise, behind one row with its name. */
export function Disclosure({
  summary,
  open = false,
  children,
}: {
  summary: string
  /** Opens it. Set it once: the athlete opens and closes it from there. */
  open?: boolean
  children: ReactNode
}) {
  return (
    <Card as="details" className="group" open={open || undefined}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-[inherit] px-4 font-bold text-muted -outline-offset-2">
        <ChevronRight aria-hidden className="size-5 group-open:rotate-90" />
        {summary}
      </summary>
      {children}
    </Card>
  )
}
