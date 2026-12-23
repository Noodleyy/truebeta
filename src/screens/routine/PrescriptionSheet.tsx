import { Check, Pencil, Trash2 } from 'lucide-react'
import { useState, type ReactNode, type RefObject } from 'react'
import { renameExercise, type Exercise } from '../../data/exercises.ts'
import type { Prescription, Range } from '../../data/routines.ts'
import { Alert } from '../../ui/Alert.tsx'
import { AmountField } from '../../ui/AmountField.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { capitalize } from '../../ui/capitalize.ts'
import { Sheet } from '../../ui/Sheet.tsx'
import { Stepper } from '../../ui/Stepper.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { useSave } from '../useSave.ts'
import { measureTypes } from './measureTypes.ts'
import { readRange, toRangeText, type RangeText } from './optionalRange.ts'

const isValid = ({ min, max }: Range) => min <= max
const reversed = (what: string) => `The ${what} range ends below its start.`
const describeProblem = (what: string, problem: 'not a number' | 'reversed') =>
  problem === 'reversed' ? reversed(what) : `Give the ${what} as a number.`

export function PrescriptionSheet({
  prescription,
  exercise,
  onDone,
  onRemove,
  onClose,
  fallbackFocus,
}: {
  prescription: Prescription
  exercise: Exercise
  onDone: (prescription: Prescription) => void
  onRemove: () => void
  onClose: () => void
  fallbackFocus: RefObject<HTMLButtonElement | null>
}) {
  const [sets, setSets] = useState(prescription.sets)
  const [amount, setAmount] = useState(prescription.amount)
  const [name, setName] = useState(exercise.name)
  const unit = measureTypes[exercise.measureType].label.toLowerCase()
  const [addedWeightText, setAddedWeightText] = useState(() =>
    toRangeText(prescription.addedWeight),
  )
  const [restText, setRestText] = useState(() => toRangeText(prescription.rest))
  const [tempoText, setTempoText] = useState(prescription.tempo ?? '')
  const addedWeight = readRange(addedWeightText)
  const rest = readRange(restText, { whole: true })
  const tempo = tempoText.trim()

  const problem =
    (!isValid(sets) && reversed('sets')) ||
    (!isValid(amount) && reversed(unit)) ||
    (addedWeight.problem && describeProblem('added weight', addedWeight.problem)) ||
    (rest.problem && describeProblem('rest', rest.problem)) ||
    (tempo && !/^\d{4}$/.test(tempo) && 'Give the tempo as four digits, such as 3010.') ||
    undefined

  const { error, save } = useSave()

  const newName = name.trim()

  /** Stores a changed name. False when that is not possible. */
  const rename = async () => {
    if (!newName) return false
    if (newName === exercise.name) return true
    return save(() => renameExercise(exercise.id, newName))
  }

  const done = async () => {
    if (problem || !(await rename())) return
    const changed: Prescription = { ...prescription, sets, amount }
    // Left out rather than stored as empty.
    delete changed.addedWeight
    delete changed.rest
    delete changed.tempo
    if (addedWeight.range) changed.addedWeight = addedWeight.range
    if (rest.range) changed.rest = rest.range
    if (tempo) changed.tempo = tempo
    onDone(changed)
  }

  return (
    <Sheet title={exercise.name} onClose={onClose} fallbackFocus={fallbackFocus}>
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

      {!newName && <Alert>Give the exercise a name.</Alert>}
      {error && <Alert>{error}</Alert>}

      <RangeSteppers label="sets" range={sets} onChange={setSets} />
      <RangeSteppers label={unit} range={amount} onChange={setAmount} />
      <AmountRange
        legend="Added weight (kg)"
        label="added weight"
        step={0.5}
        text={addedWeightText}
        onChange={setAddedWeightText}
      />
      <AmountRange
        legend="Rest (s)"
        label="rest"
        step={15}
        text={restText}
        onChange={setRestText}
      />
      <TextField
        label="Tempo"
        inputMode="numeric"
        value={tempoText}
        onChange={(event) => setTempoText(event.target.value)}
      />
      {problem && <Alert>{problem}</Alert>}

      <div className="flex gap-2">
        <IconButton name="Remove from routine" Icon={Trash2} variant="danger" onClick={onRemove} />
        <IconButton
          name="Done"
          Icon={Check}
          variant="primary"
          className="flex-1"
          // Not `disabled`: it stays focusable, so that it can be found and explained.
          aria-disabled={problem !== undefined || !newName}
          onClick={() => void done()}
        />
      </div>
    </Sheet>
  )
}

function AmountRange({
  legend,
  label,
  step,
  text,
  onChange,
}: {
  legend: string
  label: string
  step: number
  text: RangeText
  onChange: (text: RangeText) => void
}) {
  const end = (key: keyof RangeText) => (
    <AmountField
      label={`${label} ${key}`}
      text={text[key]}
      step={step}
      onChange={(typed) => onChange({ ...text, [key]: typed })}
    />
  )
  return <RangeFieldset legend={legend} from={end('from')} to={end('to')} />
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
    <RangeFieldset
      legend={capitalize(label)}
      from={
        <Stepper
          label={`${label} from`}
          value={range.min}
          min={1}
          onChange={(min) => onChange({ ...range, min })}
        />
      }
      to={
        <Stepper
          label={`${label} to`}
          value={range.max}
          min={1}
          onChange={(max) => onChange({ ...range, max })}
        />
      }
    />
  )
}

/** The two ends of a range side by side. */
function RangeFieldset({ legend, from, to }: { legend: string; from: ReactNode; to: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1 text-muted">{legend}</legend>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {from}
        <span aria-hidden>–</span>
        {to}
      </div>
    </fieldset>
  )
}
