import { useExercises } from '../../data/exercises.ts'
import { useMeasurements } from '../../data/measurements.ts'
import { notArchived, stepRuns, useProgress, withoutDeload } from '../../data/progress.ts'
import { paths } from '../../domain-ui/routes.ts'
import { EmptyHint } from '../../ui/EmptyHint.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { Screen } from '../../domain-ui/Screen.tsx'
import { ArchivedGroup } from '../../domain-ui/ArchivedGroup.tsx'
import { PutAwayMessage } from '../../domain-ui/PutAwayMessage.tsx'
import { describeLatest } from '../../domain-ui/describeMeasurement.ts'
import { describeValues } from '../../domain-ui/measureTypes.ts'
import { TrendLine } from './TrendLine.tsx'
import { Card } from '../../ui/Card.tsx'

export function ProgressScreen({
  markedId,
}: {
  /** The Exercise that stands beside the list, from 1024 px. */
  markedId?: string | undefined
}) {
  const progress = useProgress()
  const exercises = useExercises()
  const measurements = useMeasurements()
  const measured = measurements?.at(-1)
  const current = notArchived(progress ?? [])
  // Also one that was never logged: this is the only place to bring it back.
  const archived = (exercises ?? [])
    .filter((exercise) => exercise.archived)
    .map(({ id, name }) => {
      const logged = progress?.some(({ exercise }) => exercise.id === id)
      return { id, name, to: logged ? paths.exerciseProgress(id) : undefined }
    })

  return (
    <Screen title="Progress">
      <PutAwayMessage />
      {measured && (
        <Card>
          <ListLink to={paths.pancake()}>
            <span className="font-bold">Pancake</span>{' '}
            <span className="text-muted">{describeLatest(measured)}</span>
          </ListLink>
        </Card>
      )}
      {progress?.length === 0 && measurements?.length === 0 && (
        <EmptyHint
          picture={
            <svg viewBox="0 0 100 40" className="w-full fill-none stroke-accent stroke-2">
              <polyline points="2,34 22,28 40,30 58,18 76,20 98,6" />
            </svg>
          }
        >
          Your progress will show up here.
        </EmptyHint>
      )}
      {current.length > 0 && (
        <ul data-motion-list aria-label="Exercises" className="flex flex-col gap-3">
          {current.map(({ exercise, results, latest }) => (
            <Card as="li" key={exercise.id}>
              <ListLink
                to={paths.exerciseProgress(exercise.id)}
                aria-current={exercise.id === markedId ? 'true' : undefined}
              >
                <span className="flex w-full items-center justify-between gap-4">
                  <span className="flex min-w-0 flex-col">
                    <span className="font-bold break-words">{exercise.name}</span>
                    <span className="text-muted">
                      {describeValues([latest.value], exercise.measureType)}
                    </span>
                  </span>
                  <TrendLine
                    runs={stepRuns(withoutDeload(results)).map((run) =>
                      run.map((result) => result.value),
                    )}
                  />
                </span>
              </ListLink>
            </Card>
          ))}
        </ul>
      )}
      <ArchivedGroup kind="exercise" items={archived} markedId={markedId} />
    </Screen>
  )
}
