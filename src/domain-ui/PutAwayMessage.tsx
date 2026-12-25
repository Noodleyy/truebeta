import { UndoMessage } from '../ui/UndoMessage.tsx'
import { describePutAway, usePutAway } from './usePutAway.ts'

export function PutAwayMessage() {
  const { putAway, restore } = usePutAway()
  return (
    <UndoMessage
      message={describePutAway(putAway)}
      onUndo={async () => {
        if (putAway) await restore(putAway.kind, putAway.id)
      }}
    />
  )
}
