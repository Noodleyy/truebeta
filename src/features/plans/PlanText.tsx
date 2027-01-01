import type { BuiltInPlan } from '../../data/builtInPlans.ts'
import { Credit } from '../../domain-ui/Credit.tsx'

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
      <Credit credit={credit} />
    </div>
  )
}
