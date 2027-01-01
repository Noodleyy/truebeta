import { useEffect, useRef } from 'react'
import { UndoMessage } from '../ui/UndoMessage.tsx'
import { describePutAway, usePutAway } from './usePutAway.ts'

export function PutAwayMessage() {
  const { putAway, undo } = usePutAway()
  const undoButton = useRef<HTMLButtonElement>(null)
  // A Plan is deleted at the end of the screen, by a button that goes: the focus moves to Undo,
  // which also brings the message into view.
  const deletedPlan = putAway?.kind === 'plan' && putAway.how === 'deleted' ? putAway.id : undefined
  useEffect(() => {
    if (deletedPlan) undoButton.current?.focus()
  }, [deletedPlan])
  return <UndoMessage message={describePutAway(putAway)} onUndo={undo} undoRef={undoButton} />
}
