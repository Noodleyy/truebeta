import { useExercises } from '../../data/exercises.ts'
import { stepRuns, useProgress } from '../../data/progress.ts'
import { paths } from '../../routes.ts'
import { ListLink } from '../../ui/ListLink.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { ArchivedGroup } from '../ArchivedGroup.tsx'
import { PutAwayMessage } from '../PutAwayMessage.tsx'
import { describeValues } from '../routine/measureTypes.ts'
import { TrendLine } from './TrendLine.tsx'

export function ProgressScreen() {
  const progress = useProgress()
  const exercises = useExercises()
  const current = progress?.filter(({ exercise }) => !exercise.archived) ?? []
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
      {current.length > 0 && (
        <ul aria-label="Exercises" className="divide-y divide-edge rounded-2xl bg-card">
          {current.map(({ exercise, results }) => (
            <li key={exercise.id}>
              <ListLink to={paths.exerciseProgress(exercise.id)}>
                <span className="flex w-full items-center justify-between gap-4">
                  <span className="flex min-w-0 flex-col">
                    <span className="font-bold break-words">{exercise.name}</span>
                    <span className="text-muted">
                      {describeValues([results.at(-1)!.value], exercise.measureType)}
                    </span>
                  </span>
                  <TrendLine
                    runs={stepRuns(results).map((run) => run.map((result) => result.value))}
                  />
                </span>
              </ListLink>
            </li>
          ))}
        </ul>
      )}
      <ArchivedGroup kind="exercise" items={archived} />
    </Screen>
  )
}
