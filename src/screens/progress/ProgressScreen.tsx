import { stepRuns, useProgress } from '../../data/progress.ts'
import { paths } from '../../routes.ts'
import { ListLink } from '../../ui/ListLink.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { describeValues } from '../routine/measureTypes.ts'
import { TrendLine } from './TrendLine.tsx'

export function ProgressScreen() {
  const progress = useProgress()

  return (
    <Screen title="Progress">
      {progress !== undefined && progress.length > 0 && (
        <ul aria-label="Exercises" className="divide-y divide-edge rounded-2xl bg-card">
          {progress.map(({ exercise, results }) => (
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
    </Screen>
  )
}
