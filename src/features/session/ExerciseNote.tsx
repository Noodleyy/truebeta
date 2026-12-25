import { Check, NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { setExerciseNote } from '../../data/sessions.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button, IconButton } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { TextArea } from '../../ui/TextArea.tsx'
import { useSave } from '../../ui/useSave.ts'

/** The button that shows the note of a Session exercise, and its sheet. */
export function ExerciseNote({
  sessionId,
  sessionExerciseId,
  value,
  hidden,
}: {
  sessionId: string
  sessionExerciseId: string
  /** Empty without one. */
  value: string
  hidden: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        name={`Exercise note, ${value || 'none'}`}
        Icon={NotebookPen}
        className="min-w-0 shrink px-4"
        hidden={hidden}
        onClick={() => setOpen(true)}
      >
        {value && <span className="max-w-40 truncate">{value}</span>}
      </Button>
      {open && (
        <NoteSheet
          value={value}
          onChange={(note) => setExerciseNote(sessionId, sessionExerciseId, note)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

/** Saves while typing, as the note of the whole Session does. */
function NoteSheet({
  value,
  onChange,
  onClose,
}: {
  value: string
  onChange: (note: string) => Promise<void>
  onClose: () => void
}) {
  // The field keeps its own text: the stored one arrives a moment later, which moves the cursor.
  const [note, setNote] = useState(value)
  const { error, saveEach } = useSave()
  return (
    <Sheet title="Exercise note" onClose={onClose}>
      <TextArea
        label="Note"
        value={note}
        onChange={(event) => {
          const next = event.target.value
          setNote(next)
          void saveEach(() => onChange(next))
        }}
      />
      {error && <Alert>{error}</Alert>}
      <IconButton name="Done" shape="wide" Icon={Check} variant="primary" onClick={onClose} />
    </Sheet>
  )
}
