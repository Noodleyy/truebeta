import { Eraser, Gauge } from 'lucide-react'
import { useState } from 'react'
import { setRpe } from '../../data/sessions.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button, IconButton } from '../../ui/Button.tsx'
import { NumberChoices } from '../../ui/NumberChoices.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useSave } from '../../ui/useSave.ts'
import { describeRpe } from './describeRpe.ts'

const choices = Array.from({ length: 10 }, (_, index) => index + 1)

/** The button that shows the RPE of a Session exercise, and its sheet. */
export function Rpe({
  sessionId,
  sessionExerciseId,
  value,
}: {
  sessionId: string
  sessionExerciseId: string
  value: number | undefined
}) {
  const [open, setOpen] = useState(false)
  const { error, save } = useSave()

  const pick = (rpe: number | undefined) =>
    save(async () => {
      await setRpe(sessionId, sessionExerciseId, rpe)
      setOpen(false)
    })

  return (
    <>
      <Button
        name={`RPE, ${value ?? 'none'}`}
        Icon={Gauge}
        className="px-4"
        onClick={() => setOpen(true)}
      >
        {value !== undefined && describeRpe(value)}
      </Button>
      {open && (
        <Sheet title="RPE" onClose={() => setOpen(false)}>
          <p className="text-muted">How hard it felt, from 1 to 10.</p>
          <NumberChoices
            legend="RPE"
            values={choices}
            value={value}
            onChoose={(rpe) => void pick(rpe)}
          />
          {value !== undefined && (
            <IconButton name="Clear RPE" Icon={Eraser} onClick={() => void pick(undefined)} />
          )}
          {error && <Alert>{error}</Alert>}
        </Sheet>
      )}
    </>
  )
}
