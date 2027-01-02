import { ChevronRight, Route } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import type { BuiltInPlan } from '../../data/builtInPlans.ts'
import { describePlanSize } from '../../domain-ui/describePlanSize.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Subheading } from '../../domain-ui/Screen.tsx'
import { Card } from '../../ui/Card.tsx'
import { ListLink } from '../../ui/ListLink.tsx'

/** The Built-in plans that the athlete does not have. The heading goes with the last row. */
export function TrainingPlans({
  plans,
  lastRow,
}: {
  plans: BuiltInPlan[]
  /** A list item below them, for what else can be started on. */
  lastRow?: ReactNode
}) {
  const headingId = useId()
  if (plans.length === 0 && !lastRow) return null
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <Subheading className="text-lg font-bold">
        <span id={headingId}>Training plans</span>
      </Subheading>
      <ul data-motion-list aria-labelledby={headingId} className="flex flex-col gap-3">
        {plans.map((plan) => (
          <Card as="li" key={plan.id}>
            <ListLink to={paths.builtInPlan(plan.id)} row>
              <span
                aria-hidden
                className="flex size-12 shrink-0 items-center justify-center rounded-hold bg-fill"
              >
                <Route className="size-6" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-bold break-words">{plan.name}</span>{' '}
                <span className="text-muted">{describePlanSize(plan)}</span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0" />
            </ListLink>
          </Card>
        ))}
        {lastRow}
      </ul>
    </section>
  )
}
