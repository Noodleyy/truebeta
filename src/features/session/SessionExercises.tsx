import { clsx } from 'clsx'
import { ArrowLeftRight, Check, Flag, ListOrdered, Plus, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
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
import { Button, IconButton } from '../../ui/Button.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { ListRow } from '../../ui/ListRow.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { AddExerciseSheet } from '../../domain-ui/AddExerciseSheet.tsx'
import { useSave } from '../../ui/useSave.ts'
import { finishedState, placeIn, type FromSummary, type Position } from './position.ts'
import type { RemovedExercise } from './RemovedMessage.tsx'
import { Card } from '../../ui/Card.tsx'
import { ExerciseHint } from '../../prototype138/Elsewhere.tsx'

/**
 * All Exercises of the Session, to jump, add, swap, remove and finish: behind a button, from
 * 1024 px beside the logging screen. `action` goes in the header at any width, as it holds the
 * dialogs, which stay open across 1024 px.
 */
export function useSessionExercises({
  session,
  exercises,
  currentId,
  desktop,
  logButton,
  undoButton,
  onPlace,
  onRemoved,
  onSwapped,
}: {
  session: Session
  exercises: Exercise[]
  /** The Session exercise on screen. */
  currentId: string
  desktop: boolean
  logButton: RefObject<HTMLButtonElement | null>
  undoButton: RefObject<HTMLButtonElement | null>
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

  // Beside the logging screen nothing closes that would give the focus back: it moves to the check
  // button of the chosen Exercise, or to Undo, as soon as that is there.
  const focusNext = useRef<{ undo: true } | { sessionExerciseId: string }>(undefined)
  useEffect(() => {
    const next = focusNext.current
    if (!next) return
    const button =
      'undo' in next ? undoButton : next.sessionExerciseId === currentId ? logButton : undefined
    if (!button?.current) return
    button.current.focus()
    focusNext.current = undefined
  })

  const show = (position: Position) => {
    if (desktop) focusNext.current = { sessionExerciseId: position.sessionExerciseId }
    onPlace(position)
    close()
  }

  const remove = async (removed: SessionExercise) => {
    await removeSessionExercise(session.id, removed.id)
    const index = session.exercises.indexOf(removed)
    const neighbour = session.exercises[index + 1] ?? session.exercises[index - 1]
    if (removed.id === currentId && neighbour) onPlace(placeIn(neighbour))
    const kept = isFilled(removed)
    if (desktop && neighbour)
      focusNext.current = kept
        ? { undo: true }
        : { sessionExerciseId: removed.id === currentId ? neighbour.id : currentId }
    onRemoved(kept ? { exercise: removed, name: nameOf(removed), index } : undefined)
    close()
  }

  const list = {
    session,
    nameOf,
    currentId,
    onJump: (each: SessionExercise) => show(placeIn(each)),
    onSwap: (each: SessionExercise) => setOpen({ swap: each }),
    onRemove: remove,
    onAdd: () => setOpen('add'),
  }

  const action = (
    <>
      {!desktop && (
        <IconButton
          name="All exercises"
          Icon={ListOrdered}
          variant="quiet"
          onClick={() => setOpen('list')}
        />
      )}
      {open === 'list' && (
        <Sheet title="Exercises" onClose={close} fallbackFocus={logButton}>
          <ExerciseList {...list} />
        </Sheet>
      )}
      {open === 'add' && (
        <AddExerciseSheet
          exercises={exercises}
          fallbackFocus={logButton}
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
          fallbackFocus={logButton}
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

  return { action, aside: desktop && <ExerciseAside {...list} /> }
}

interface ListProps {
  session: Session
  nameOf: (each: SessionExercise) => string
  currentId: string
  onJump: (each: SessionExercise) => void
  onSwap: (each: SessionExercise) => void
  onRemove: (each: SessionExercise) => Promise<void>
  onAdd: () => void
}

/** The Exercises beside the logging screen, and how to reach it by keyboard. */
function ExerciseAside(props: ListProps) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h2 id={titleId} className="text-xl font-bold">
        Exercises
      </h2>
      <ExerciseList {...props} beside />
      {/* Only with a mouse: a touch screen mostly has no keyboard. */}
      <p className="hidden text-center text-sm text-muted [@media(hover:hover)_and_(pointer:fine)]:block">
        ↑↓ number · ←→ set · Enter log
      </p>
    </section>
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
  beside = false,
}: ListProps & {
  /** Beside the logging screen there is room for words. */
  beside?: boolean
}) {
  const { error, save } = useSave()
  const from = useLocation().state as FromSummary | null
  return (
    <>
      <Card
        as="ul"
        data-motion-list
        aria-label="In this session"
        className="divide-y divide-edge"
        tone={beside ? 'card' : 'fill'}
      >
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
                {logged === 0 && (
                  <ExerciseHint
                    prescription={session.prescriptions.find((p) => p.id === each.prescriptionId)}
                  />
                )}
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
      <div className="flex flex-wrap justify-center gap-4">
        {beside ? (
          <Button name="Add exercise" Icon={Plus} className="px-4" onClick={onAdd}>
            Add exercise
          </Button>
        ) : (
          <IconButton name="Add exercise" Icon={Plus} onClick={onAdd} />
        )}
        <IconLink
          to={paths.summary(session.id)}
          state={finishedState(from)}
          name="Finish"
          Icon={Flag}
          variant="secondary"
          wordOnDesktop={beside}
        />
      </div>
    </>
  )
}
