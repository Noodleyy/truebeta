import { ChartLine, Table } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { bestResult, useProgress, type ExerciseProgress } from '../../data/progress.ts'
import { paths } from '../../routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { describeValues, measureTypes } from '../routine/measureTypes.ts'
import { sessionDate } from '../session/describeSession.ts'
import type { ResultsProps } from './ProgressChart.tsx'

const ProgressChart = lazy(() =>
  // Without a connection the rest of the screen must keep working.
  import('./ProgressChart.tsx').catch(() => ({ default: ChartMissing })),
)

function ChartMissing() {
  return <Alert>The chart could not be loaded. Reload to try again, or open the table.</Alert>
}

export function ExerciseProgressScreen() {
  const { id } = useParams()
  const progress = useProgress()
  if (!progress) return null
  const shown = progress.find(({ exercise }) => exercise.id === id)
  if (!shown) return <Navigate to={paths.progress()} replace />
  return <ProgressOf {...shown} />
}

function ProgressOf({ exercise, results }: ExerciseProgress) {
  const [asTable, setAsTable] = useState(false)
  const { name, measureType } = exercise
  const best = bestResult(results)
  const label = `${name}, best Set per Session`
  const weighted = results.some((result) => result.addedWeight !== undefined)
  const unit = measureTypes[measureType].label

  return (
    <Screen title={name} back={paths.progress()}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex flex-col">
          <span className="break-words text-muted">
            {best.step ? `Best on ${best.step.name}` : 'Best'}
          </span>
          <span className="text-2xl font-bold">{describeValues([best.value], measureType)}</span>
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
          {weighted && <h2 className="font-bold">{unit}</h2>}
          <ProgressChart label={label} results={results} measureType={measureType} />
          {weighted && (
            <>
              <h2 className="font-bold">Added weight (kg)</h2>
              <ProgressChart
                label={`${name}, Added weight per Session`}
                results={results}
                measureType={measureType}
                shows="addedWeight"
              />
            </>
          )}
        </Suspense>
      )}
    </Screen>
  )
}

/** The same data as the charts, the newest first as in History. */
function ResultsTable({ label, results, measureType }: ResultsProps) {
  const stepped = results.some((result) => result.step)
  const weighted = results.some((result) => result.addedWeight !== undefined)
  return (
    <table className="w-full rounded-2xl bg-card">
      <caption className="sr-only">{label}</caption>
      <thead className="align-bottom text-muted">
        <tr>
          <th scope="col" className="px-3 py-2 text-left">
            Date
          </th>
          {stepped && (
            <th scope="col" className="px-3 py-2 text-left">
              Step
            </th>
          )}
          <th scope="col" className="px-3 py-2 text-right">
            {measureTypes[measureType].label}
          </th>
          {weighted && (
            <th scope="col" className="px-3 py-2 text-right">
              Added weight (kg)
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {results.toReversed().map((result) => (
          <tr key={`${result.sessionId} ${result.step?.id}`} className="border-t border-edge">
            <th scope="row" className="px-3 py-2 text-left font-normal">
              {sessionDate(result)}
            </th>
            {stepped && <td className="px-3 py-2 break-words">{result.step?.name ?? '–'}</td>}
            <td className="px-3 py-2 text-right font-bold">{result.value}</td>
            {weighted && <td className="px-3 py-2 text-right">{result.addedWeight ?? 0}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
