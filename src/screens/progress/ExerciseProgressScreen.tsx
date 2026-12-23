import { ChartLine, Table } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { useProgress, type ExerciseProgress } from '../../data/progress.ts'
import { paths } from '../../routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { describeValues, measureTypes } from '../routine/measureTypes.ts'
import { sessionDate } from '../session/describeSession.ts'

const ProgressChart = lazy(() =>
  // Without a connection the rest of the screen must keep working.
  import('./ProgressChart.tsx').catch(() => ({ default: ChartMissing })),
)

function ChartMissing() {
  return <Alert>The chart could not be loaded. The table shows the same data.</Alert>
}

export function ExerciseProgressScreen() {
  const { id } = useParams()
  const progress = useProgress()
  if (!progress) return null
  const shown = progress.find(({ exercise }) => exercise.id === id)
  if (!shown) return <Navigate to={paths.progress()} replace />
  return <Progress {...shown} />
}

function Progress({ exercise, results }: ExerciseProgress) {
  const [asTable, setAsTable] = useState(false)
  const { name, measureType } = exercise
  const best = Math.max(...results.map((result) => result.value))
  const label = `${name}, best Set per Session`

  return (
    <Screen title={name} back={paths.progress()}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex flex-col">
          <span className="text-muted">Best</span>
          <span className="text-2xl font-bold">{describeValues([best], measureType)}</span>
        </p>
        <IconButton
          name={asTable ? 'Show chart' : 'Show table'}
          Icon={asTable ? ChartLine : Table}
          onClick={() => setAsTable(!asTable)}
        />
      </div>
      {asTable ? (
        <ResultsTable label={label} results={results} measureType={measureType} />
      ) : (
        <Suspense fallback={<div className="h-64 rounded-2xl bg-card" />}>
          <ProgressChart label={label} results={results} measureType={measureType} />
        </Suspense>
      )}
    </Screen>
  )
}

/** The same data as the chart, the newest first as in History. */
function ResultsTable({
  label,
  results,
  measureType,
}: { label: string; measureType: ExerciseProgress['exercise']['measureType'] } & Pick<
  ExerciseProgress,
  'results'
>) {
  return (
    <table className="w-full rounded-2xl bg-card">
      <caption className="sr-only">{label}</caption>
      <thead className="text-muted">
        <tr>
          <th scope="col" className="px-4 py-2 text-left">
            Date
          </th>
          <th scope="col" className="px-4 py-2 text-right">
            {measureTypes[measureType].label}
          </th>
        </tr>
      </thead>
      <tbody>
        {results.toReversed().map((result) => (
          <tr key={result.sessionId} className="border-t border-edge">
            <th scope="row" className="px-4 py-2 text-left font-normal">
              {sessionDate(result)}
            </th>
            <td className="px-4 py-2 text-right font-bold">{result.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
