import type { Ref } from 'react'
import { restoreRestTimer, type RestTimer } from '../../data/restTimer.ts'
import {
  logSet,
  restoreSessionExercise,
  type LoggedSet,
  type SessionExercise,
} from '../../data/sessions.ts'
import { UndoMessage } from '../../ui/UndoMessage.tsx'
import { placeIn, type Position } from './position.ts'

/** A Session exercise that was taken out, and what it takes to put it back. */
export interface RemovedExercise {
  exercise: SessionExercise
  name: string
  index: number
}

/** A logged Set that was taken back from its place. `name` is that of its Exercise. */
interface TakenBackSet {
  sessionExerciseId: string
  name: string
  index: number
  set: LoggedSet
  /** The Rest timer this Set started, if it was still there. */
  rest: RestTimer | undefined
}

export type Removed = RemovedExercise | TakenBackSet

export const isTakenBack = (removed: Removed | undefined): removed is TakenBackSet =>
  removed !== undefined && 'set' in removed

/** Says what was removed from the Session, with a way to undo it. */
export function RemovedMessage({
  sessionId,
  removed,
  undoRef,
  onUndone,
}: {
  sessionId: string
  removed: Removed | undefined
  undoRef?: Ref<HTMLButtonElement> | undefined
  /** With the place to show, where what was removed is back. */
  onUndone: (place: Position) => void
}) {
  return (
    <UndoMessage
      message={removed && describe(removed)}
      undoRef={undoRef}
      onUndo={async () => {
        if (!removed) return
        onUndone(await restore(sessionId, removed))
      }}
    />
  )
}

const describe = (removed: Removed) =>
  isTakenBack(removed)
    ? `${removed.name} set ${removed.index + 1} taken back`
    : `${removed.name} removed`

async function restore(sessionId: string, removed: Removed): Promise<Position> {
  if (isTakenBack(removed)) {
    const { sessionExerciseId, index, set } = removed
    await logSet(sessionId, sessionExerciseId, index, set)
    if (removed.rest) restoreRestTimer(removed.rest)
    return { sessionExerciseId, set: index }
  }
  await restoreSessionExercise(sessionId, removed.exercise, removed.index)
  return placeIn(removed.exercise)
}
