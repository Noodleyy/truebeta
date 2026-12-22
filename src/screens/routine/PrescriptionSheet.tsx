import { Check, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { renameExercise, type Exercise } from '../../data/exercises.ts'
import type { Prescription, Range } from '../../data/routines.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { Stepper } from '../../ui/Stepper.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { useSave } from '../useSave.ts'

const isValid = ({ min, max }: Range) => min <= max

export function PrescriptionSheet({
  prescription,
  exercise,
  onDone,
  onRemove,
  onClose,
}: {
  prescription: Prescription
  exercise: Exercise
  onDone: (prescription: Prescription) => void
  onRemove: () => void
  onClose: () => void
}) {
  const [sets, setSets] = useState(prescription.sets)
  const [amount, setAmount] = useState(prescription.amount)
  const [name, setName] = useState(exercise.name)
  const unit = exercise.measureType === 'reps' ? 'reps' : 'seconds'
  const invalid = !isValid(sets) ? 'sets' : !isValid(amount) ? unit : undefined

  const { error, save } = useSave()

  const rename = async () => {
    if (name.trim()) await save(() => renameExercise(exercise.id, name.trim()))
  }

  return (
    <Sheet title={exercise.name} onClose={onClose}>
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void rename()
        }}
      >
        <div className="flex-1">
          <TextField
            label="Exercise name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <IconButton type="submit" name="Rename" Icon={Pencil} />
      </form>

      {error && <Alert>{error}</Alert>}

      <RangeSteppers label="sets" range={sets} onChange={setSets} />
      <RangeSteppers label={unit} range={amount} onChange={setAmount} />
      {invalid && <Alert>The {invalid} range ends below its start.</Alert>}

      <div className="flex gap-2">
        <IconButton name="Remove from routine" Icon={Trash2} variant="danger" onClick={onRemove} />
        <IconButton
          name="Done"
          Icon={Check}
          variant="primary"
          className="flex-1"
          // Not `disabled`: it stays focusable, so that it can be found and explained.
          aria-disabled={invalid !== undefined}
          onClick={() => {
            if (!invalid) onDone({ ...prescription, sets, amount })
          }}
        />
      </div>
    </Sheet>
  )
}

function RangeSteppers({
  label,
  range,
  onChange,
}: {
  label: string
  range: Range
  onChange: (range: Range) => void
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-muted capitalize">{label}</legend>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Stepper
          label={`${label} from`}
          value={range.min}
          min={1}
          onChange={(min) => onChange({ ...range, min })}
        />
        <span aria-hidden>–</span>
        <Stepper
          label={`${label} to`}
          value={range.max}
          min={1}
          onChange={(max) => onChange({ ...range, max })}
        />
      </div>
    </fieldset>
  )
}
