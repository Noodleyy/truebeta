import { ExternalLink } from 'lucide-react'
import type { BuiltInPlan } from '../../data/builtInPlans.ts'

/** What a Built-in plan is for, how it works and whom it comes from. */
export function PlanText({ builtIn }: { builtIn: BuiltInPlan }) {
  const { summary, points, credit } = builtIn
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg">{summary}</p>
      <ul className="flex flex-col gap-2">
        {points.map(({ title, text }) => (
          <li key={title}>
            <strong>{title}:</strong> <span>{text}</span>
          </li>
        ))}
      </ul>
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
    </div>
  )
}
