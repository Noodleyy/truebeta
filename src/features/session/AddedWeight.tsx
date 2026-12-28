import { Check, Weight } from 'lucide-react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { setAddedWeight } from '../../data/sessions.ts'
import { Alert } from '../../ui/Alert.tsx'
import { parseAmount } from '../../ui/amount.ts'
import { AmountField } from '../../ui/AmountField.tsx'
import { Button, IconButton } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useSave } from '../../ui/useSave.ts'
import { describeAddedWeight } from '../../domain-ui/describeSession.ts'

/**
 * The button that shows the Added weight of a Session exercise, and its sheet. An Exercise that
 * does not use Added weight has it only while one is recorded.
 */
export function AddedWeight({
  sessionId,
  sessionExerciseId,
  value,
  used,
  hidden,
  nextFocus,
}: {
  sessionId: string
  sessionExerciseId: string
  value: number | undefined
  /** Whether the Exercise uses Added weight. */
  used: boolean
  hidden: boolean
  /** Gets the focus when the button goes. */
  nextFocus: RefObject<HTMLElement | null>
}) {
  const [open, setOpen] = useState(false)
  const shows = used || value !== undefined
  // The Added weight is stored and the sheet closes in either order: only after both can the focus move.
  const gone = !shows && !open
  const wasGone = useRef(gone)
  useEffect(() => {
    if (gone && !wasGone.current) nextFocus.current?.focus()
    wasGone.current = gone
  }, [gone, nextFocus])
  const shown = value === undefined ? 'none' : describeAddedWeight(value)
  return (
    <>
      <Button
        name={`Added weight, ${shown}`}
        Icon={Weight}
        className="px-4"
        hidden={hidden || !shows}
        onClick={() => setOpen(true)}
      >
        {value !== undefined && describeAddedWeight(value)}
      </Button>
      {open && (
        <AddedWeightSheet
          value={value}
          onDone={(next) => setAddedWeight(sessionId, sessionExerciseId, next)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

function AddedWeightSheet({
  value,
  onDone,
  onClose,
}: {
  value: number | undefined
  onDone: (value: number | undefined) => Promise<void>
  onClose: () => void
}) {
  const [text, setText] = useState(String(value ?? ''))
  const next = parseAmount(text)
  const invalid = Number.isNaN(next)
  const { error, save } = useSave()

  return (
    <Sheet title="Added weight" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (invalid) return
          void save(async () => {
            // Zero is none.
            await onDone(next || undefined)
            onClose()
          })
        }}
      >
        <div className="flex items-center justify-center gap-2">
          <AmountField label="added weight" text={text} step={0.5} onChange={setText} />
          <span className="text-muted">kg</span>
        </div>
        {invalid && <Alert>Give the added weight as a number.</Alert>}
        {error && <Alert>{error}</Alert>}
        <IconButton
          type="submit"
          name="Done"
          shape="wide"
          Icon={Check}
          variant="primary"
          // Not `disabled`: it stays focusable, so that it can be found and explained.
          aria-disabled={invalid}
        />
      </form>
    </Sheet>
  )
}
