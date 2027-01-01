import { ExternalLink } from 'lucide-react'
import type { BuiltInPlan } from '../data/builtInPlans.ts'

/** Whom a Built-in plan comes from. */
export function Credit({ credit }: { credit: BuiltInPlan['credit'] }) {
  return (
    <div className="text-muted">
      <p>{credit.text}</p>
      <p className="flex gap-4">
        {credit.links.map(({ label, href }) => (
          <a
            key={href}
            className="inline-flex min-h-11 items-center gap-1 font-bold underline underline-offset-4"
            href={href}
            target="_blank"
            rel="noreferrer"
          >
            {label} <ExternalLink aria-hidden className="size-4" />
          </a>
        ))}
      </p>
    </div>
  )
}
