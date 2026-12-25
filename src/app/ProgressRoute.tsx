import { useParams } from 'react-router'
import { notArchived, useProgress } from '../data/progress.ts'
import { ExerciseProgressScreen } from '../features/progress/ExerciseProgressScreen.tsx'
import { ProgressScreen } from '../features/progress/ProgressScreen.tsx'
import { ListDetail } from './ListDetail.tsx'

/** Progress and the charts of an Exercise: `/progress` and `/progress/:id`. */
export function ProgressRoute() {
  const { id } = useParams()
  const progress = useProgress()
  const ids = notArchived(progress ?? []).map(({ exercise }) => exercise.id)

  return (
    <ListDetail
      urlId={id}
      ids={ids}
      // An Archived one is chosen from the list too.
      splits={ids.length > 0 || (id !== undefined && progress !== undefined)}
      list={(markedId) => <ProgressScreen markedId={markedId} />}
      detail={(shown) => <ExerciseProgressScreen key={shown} id={shown} />}
    />
  )
}
