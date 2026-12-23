import { UndoMessage } from './UndoMessage.tsx'
import { usePutAway } from './usePutAway.ts'

export function PutAwayMessage() {
  const { putAway, restore } = usePutAway()
  return (
    <UndoMessage
      message={putAway && `${putAway.name} ${putAway.how}`}
      onUndo={async () => {
        if (putAway) await restore(putAway.kind, putAway.id)
      }}
    />
  )
}
