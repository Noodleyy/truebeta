import { ChevronRight } from 'lucide-react'
import type { PancakeMeasurement } from '../../data/measurements.ts'
import { describeResult, measuredDay } from '../../domain-ui/describeMeasurement.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Card } from '../../ui/Card.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { AngleDrawing } from './AngleDrawing.tsx'

/** Measurements, in the order given, each leading to its page. */
export function MeasurementList({ measurements }: { measurements: PancakeMeasurement[] }) {
  return (
    <Card as="ul" aria-label="Measurements" className="divide-y divide-edge">
      {measurements.map((measurement) => (
        <li key={measurement.id}>
          <ListLink to={paths.measurement(measurement.id)} row>
            <span className="flex w-16 shrink-0 justify-center">
              {measurement.angle !== undefined && (
                <AngleDrawing angle={measurement.angle} hidden className="h-12 w-16" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-bold">{describeResult(measurement)}</span>
              {measurement.angle !== undefined && measurement.touchPoints.length > 0 && (
                <span> · {measurement.touchPoints.join(', ')}</span>
              )}{' '}
              <span className="block text-sm text-muted">{measuredDay(measurement)}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </ListLink>
        </li>
      ))}
    </Card>
  )
}
