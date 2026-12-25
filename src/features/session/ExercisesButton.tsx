import { clsx } from 'clsx'
import { ArrowLeftRight, Check, Flag, ListOrdered, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import type { Exercise } from '../../data/exercises.ts'
import {
  addSessionExercise,
  isFilled,
  loggedSets,
  removeSessionExercise,
  swapSessionExercise,
  type Session,
  type SessionExercise,
} from '../../data/sessions.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { ListRow } from '../../ui/ListRow.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { AddExerciseSheet } from '../../domain-ui/AddExerciseSheet.tsx'
import { useSave } from '../../ui/useSave.ts'
import { finishedState, placeIn, type FromSummary, type Position } from './position.ts'
import type { RemovedExercise } from './RemovedMessage.tsx'
import { Card } from '../../ui/Card.tsx'

/** The button for all Exercises of the Session, and its sheets: jump, add, swap, remove, finish. */
export function ExercisesButton({
  session,
  exercises,
  currentId,
  onPlace,
  onRemoved,
  onSwapped,
}: {
  session: Session
  exercises: Exercise[]
  /** The Session exercise on screen. */
  currentId: string
  onPlace: (position: Position) => void
  /** With what can be put back: `undefined` when the removed one held nothing. */
  onRemoved: (removed: RemovedExercise | undefined) => void
  /** A swap leaves the Exercise it takes out without its empty Sets, so the others move up. */
  onSwapped: (sessionExerciseId: string) => void
}) {
  const [open, setOpen] = useState<'list' | 'add' | { swap: SessionExercise }>()
  const close = () => setOpen(undefined)
  const nameOf = (each: SessionExercise) =>
    exercises.find((known) => known.id === each.exerciseId)?.name ?? ''

  const show = (position: Position) => {
    onPlace(position)
    close()
  }

  const remove = async (removed: SessionExercise) => {
    await removeSessionExercise(session.id, removed.id)
    const index = session.exercises.indexOf(removed)
    const neighbour = session.exercises[index + 1] ?? session.exercises[index - 1]
    if (removed.id === currentId && neighbour) onPlace(placeIn(neighbour))
    onRemoved(isFilled(removed) ? { exercise: removed, name: nameOf(removed), index } : undefined)
    close()
  }

  return (
    <>
      <IconButton
        name="All exercises"
        Icon={ListOrdered}
        variant="quiet"
        onClick={() => setOpen('list')}
      />
      {open === 'list' && (
        <ExerciseList
          session={session}
          nameOf={nameOf}
          currentId={currentId}
          onJump={(each) => show(placeIn(each))}
          onSwap={(each) => setOpen({ swap: each })}
          onRemove={remove}
          onAdd={() => setOpen('add')}
          onClose={close}
        />
      )}
      {open === 'add' && (
        <AddExerciseSheet
          exercises={exercises}
          onPick={async (exercise) =>
            show({ sessionExerciseId: await addSessionExercise(session.id, exercise.id), set: 0 })
          }
          onClose={close}
        />
      )}
      {typeof open === 'object' && (
        <AddExerciseSheet
          title={`Swap ${nameOf(open.swap)}`}
          exercises={exercises.filter((each) => each.id !== open.swap.exerciseId)}
          onPick={async (exercise) => {
            const added = await swapSessionExercise(session.id, open.swap.id, exercise.id)
            onSwapped(open.swap.id)
            show({ sessionExerciseId: added, set: 0 })
          }}
          onClose={close}
        />
      )}
    </>
  )
}

function ExerciseList({
  session,
  nameOf,
  currentId,
  onJump,
  onSwap,
  onRemove,
  onAdd,
  onClose,
}: {
  session: Session
  nameOf: (each: SessionExercise) => string
  currentId: string
  onJump: (each: SessionExercise) => void
  onSwap: (each: SessionExercise) => void
  onRemove: (each: SessionExercise) => Promise<void>
  onAdd: () => void
  onClose: () => void
}) {
  const { error, save } = useSave()
  const from = useLocation().state as FromSummary | null
  return (
    <Sheet title="Exercises" onClose={onClose}>
      <Card as="ul" aria-label="In this session" className="divide-y divide-edge" tone="fill">
        {session.exercises.map((each) => {
          const name = nameOf(each)
          const logged = loggedSets(each).length
          return (
            <li key={each.id} className="flex items-center pr-1">
              <ListRow
                aria-current={each.id === currentId}
                className="min-w-0 flex-1"
                onClick={() => onJump(each)}
              >
                <span
                  className={clsx(
                    'max-w-full font-bold break-words',
                    each.id === currentId && 'underline decoration-2 underline-offset-4',
                  )}
                >
                  {name}
                </span>
                <span className="flex items-center gap-1 text-muted">
                  {`${logged} / ${each.sets.length} sets`}
                  {logged > 0 && logged === each.sets.length && (
                    <Check aria-hidden className="size-4" />
                  )}
                </span>
              </ListRow>
              <IconButton
                name={`Swap ${name}`}
                Icon={ArrowLeftRight}
                variant="quiet"
                onClick={() => onSwap(each)}
              />
              <IconButton
                name={`Remove ${name}`}
                Icon={Trash2}
                variant="quiet"
                className="text-danger"
                onClick={() => void save(() => onRemove(each))}
              />
            </li>
          )
        })}
      </Card>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-center gap-4">
        <IconButton name="Add exercise" Icon={Plus} onClick={onAdd} />
        <IconLink
          to={paths.summary(session.id)}
          state={finishedState(from)}
          name="Finish"
          Icon={Flag}
          variant="secondary"
        />
      </div>
    </Sheet>
  )
}
