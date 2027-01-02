import { useMeasurements } from '../../data/measurements.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Screen } from '../../domain-ui/Screen.tsx'
import { MeasurementList } from './MeasurementList.tsx'

/** All of them, the newest first. */
export function MeasurementsScreen() {
  const measurements = useMeasurements()
  return (
    <Screen title="Measurements" back={paths.pancake()}>
      {measurements && measurements.length > 0 && (
        <MeasurementList measurements={measurements.toReversed()} />
      )}
    </Screen>
  )
}
