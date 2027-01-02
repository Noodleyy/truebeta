import { ChevronRight } from 'lucide-react'
import type { PancakeMeasurement } from '../../data/measurements.ts'
import { describeLatest } from '../../domain-ui/describeMeasurement.ts'
import { RoutineBadge } from '../../domain-ui/RoutineBadge.tsx'
import { paths } from '../../domain-ui/routes.ts'
import { Card } from '../../ui/Card.tsx'
import { ListLink } from '../../ui/ListLink.tsx'

/** The way to the Pancake page for someone without a Pancake routine. */
export function PancakeRow({ latest }: { latest: PancakeMeasurement | undefined }) {
  return (
    <Card as="li">
      <ListLink to={paths.pancake()} row>
        <RoutineBadge icon="flexibility" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">Pancake</span>{' '}
          <span className="text-muted">
            {latest ? describeLatest(latest) : 'Measure how deep you get, or make a plan'}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </ListLink>
    </Card>
  )
}
