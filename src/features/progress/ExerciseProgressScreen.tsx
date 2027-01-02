import { Archive, ChartLine, Table } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { putAway } from '../../data/archive.ts'
import {
  hasAddedWeight,
  hasSteps,
  useProgress,
  type ExerciseProgress,
} from '../../data/progress.ts'
import type { Range } from '../../data/routines.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { FilterChoices } from '../../ui/FilterChoices.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { Screen, Subheading } from '../../domain-ui/Screen.tsx'
import { describeValues, measureTypes } from '../../domain-ui/measureTypes.ts'
import { describeAmount } from '../../domain-ui/dose.ts'
import { sessionDate } from '../../domain-ui/describeSession.ts'
import { putAwayState } from '../../domain-ui/usePutAway.ts'
import { useSave } from '../../ui/useSave.ts'
import type { ResultsProps } from './ProgressChart.tsx'
import { Card } from '../../ui/Card.tsx'
import { rememberScreen } from '../../ui/screenHistory.ts'

const allRanges = 'All'

const ProgressChart = lazy(() =>
  // Without a connection the rest of the screen must keep working.
  import('./ProgressChart.tsx').catch(() => ({ default: ChartMissing })),
)

function ChartMissing() {
  return <Alert>The chart could not be loaded. Reload to try again, or open the table.</Alert>
}

export function ExerciseProgressScreen({ id }: { id: string }) {
  const progress = useProgress()
  if (!progress) return null
  const shown = progress.find(({ exercise }) => exercise.id === id)
  if (!shown) return <Navigate to={paths.progress()} replace />
  return <ProgressOf {...shown} />
}

function ProgressOf({ exercise, ranges, ...all }: ExerciseProgress) {
  const [asTable, setAsTable] = useState(false)
  const [chosen, setChosen] = useState(allRanges)
  const { name, measureType } = exercise
  const rangeLabel = (range: Range) => describeAmount(range, measureType)
  // A range that is gone, after a Session was deleted or changed, gives way to all of them.
  const ofRange = ranges.find(({ range }) => rangeLabel(range) === chosen)
  const { results, best } = ofRange ?? all
  const label = `${name}, best Set per Session`
  const weighted = hasAddedWeight(results)
  const unit = measureTypes[measureType].label
  const navigate = useNavigate()
  const { error, save } = useSave()

  const archive = () =>
    save(async () => {
      const stayed = rememberScreen()
      const state = putAwayState(await putAway('exercise', exercise.id, name))
      if (stayed()) await navigate(paths.progress(), { replace: true, state })
    })

  return (
    <Screen
      title={name}
      back={paths.progress()}
      action={
        !exercise.archived && (
          <IconButton
            name="Archive exercise"
            Icon={Archive}
            variant="quiet"
            onClick={() => void archive()}
          />
        )
      }
    >
      {error && <Alert>{error}</Alert>}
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
      {ranges.length > 0 && (
        <FilterChoices
          legend="Range"
          choices={[allRanges, ...ranges.map(({ range }) => rangeLabel(range))]}
          value={ofRange ? chosen : allRanges}
          onChange={setChosen}
        />
      )}
      {asTable ? (
        <ResultsTable label={label} results={results} measureType={measureType} />
      ) : (
        <Suspense fallback={<Card className="h-64 lg:h-88" />}>
          {weighted && <Subheading className="font-bold">{unit}</Subheading>}
          <ProgressChart label={label} results={results} measureType={measureType} />
          {weighted && (
            <>
              <Subheading className="font-bold">Added weight (kg)</Subheading>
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
  const stepped = hasSteps(results)
  const weighted = hasAddedWeight(results)
  return (
    <Card className="p-2">
      <table className="w-full">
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
            <tr key={result.sessionId} className="border-t border-edge">
              <th scope="row" className="px-3 py-2 text-left font-normal">
                {sessionDate(result)}
                {result.deload && <span className="block text-muted">Deload week</span>}
              </th>
              {stepped && <td className="px-3 py-2 break-words">{result.step?.name ?? '–'}</td>}
              <td className="px-3 py-2 text-right font-bold">{result.value}</td>
              {weighted && <td className="px-3 py-2 text-right">{result.addedWeight ?? 0}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
