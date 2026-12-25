import { Check, Footprints } from 'lucide-react'
import { useState } from 'react'
import type { ProgressionStep } from '../../data/exercises.ts'
import { setStep } from '../../data/sessions.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { ListRow } from '../../ui/ListRow.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useSave } from '../../ui/useSave.ts'
import { Card } from '../../ui/Card.tsx'

/** The button that shows the Progression step of a Session exercise, and its sheet. */
export function StepPicker({
  sessionId,
  sessionExerciseId,
  ladder,
  value,
}: {
  sessionId: string
  sessionExerciseId: string
  ladder: ProgressionStep[]
  value: string | undefined
}) {
  const [open, setOpen] = useState(false)
  const { error, save } = useSave()
  const current = ladder.find((step) => step.id === value)

  const pick = (id: string) =>
    save(async () => {
      await setStep(sessionId, sessionExerciseId, id)
      setOpen(false)
    })

  return (
    <>
      <Button
        name={`Progression step, ${current?.name ?? 'none'}`}
        Icon={Footprints}
        className="min-w-0 shrink px-4"
        onClick={() => setOpen(true)}
      >
        {current && <span className="break-words">{current.name}</span>}
      </Button>
      {open && (
        <Sheet title="Progression step" onClose={() => setOpen(false)}>
          <Card as="ul" aria-label="Steps" className="divide-y divide-edge" tone="fill">
            {ladder.map((step) => (
              <li key={step.id}>
                <ListRow
                  aria-pressed={step.id === value}
                  onClick={() => void pick(step.id)}
                  className="font-bold break-words"
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    {step.name}
                    {step.id === value && <Check aria-hidden className="size-6 shrink-0" />}
                  </span>
                </ListRow>
              </li>
            ))}
          </Card>
          {error && <Alert>{error}</Alert>}
        </Sheet>
      )}
    </>
  )
}
