import { ArrowLeftRight, Check, Footprints, Pencil, Trash2 } from 'lucide-react'
import {
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { flushSync } from 'react-dom'
import {
  renameExercise,
  setUsesAddedWeight,
  setWeightIncrement,
  type Exercise,
  type ProgressionStep,
} from '../../data/exercises.ts'
import type { RoutinePlan } from '../../data/cycles.ts'
import type { PlannedSets } from '../../data/plans.ts'
import { stepEnds } from '../../data/ladder.ts'
import { incrementOf } from '../../data/progressHint.ts'
import type { Prescription, Range } from '../../data/routines.ts'
import { tenseWordOf } from '../../data/stretches.ts'
import { describeTempo } from '../../data/tempo.ts'
import { Alert } from '../../ui/Alert.tsx'
import { AmountField } from '../../ui/AmountField.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { capitalize } from '../../ui/capitalize.ts'
import { ChoiceGroup } from '../../ui/ChoiceGroup.tsx'
import { SelectField } from '../../ui/SelectField.tsx'
import { InPanel, Sheet } from '../../ui/Sheet.tsx'
import { Stepper } from '../../ui/Stepper.tsx'
import { Switch } from '../../ui/Switch.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { useSave } from '../../ui/useSave.ts'
import { AddExerciseSheet } from '../../domain-ui/AddExerciseSheet.tsx'
import { LadderSheet } from './LadderSheet.tsx'
import { measureTypes } from '../../domain-ui/measureTypes.ts'
import { readRange, toRangeText, type RangeText } from './optionalRange.ts'
import { HintChoice } from './HintChoice.tsx'
import { SetsPerWeek } from './SetsPerWeek.tsx'
import { WeightIncrement } from './WeightIncrement.tsx'

const isValid = ({ min, max }: Range) => min <= max
const reversed = (what: string) => `The ${what} range ends below its start.`
const describeProblem = (what: string, problem: 'not a number' | 'reversed') =>
  problem === 'reversed' ? reversed(what) : `Give the ${what} as a number.`

export function PrescriptionSheet({
  prescription,
  plan,
  pancake,
  exercise,
  draftStepIds,
  onDone,
  onChange,
  onInvalid,
  onRemove,
  exercises,
  swapping,
  onSwapping,
  onSwap,
  onClose,
  fallbackFocus,
}: {
  prescription: Prescription
  /** Of a Routine of a Plan, which has Sets for each week. */
  plan?: RoutinePlan | undefined
  /** The Routine has the mark of a Pancake routine. */
  pancake: boolean
  exercise: Exercise
  /** Step ids that the rest of the unsaved Routine holds for this Exercise. */
  draftStepIds: Set<string>
  /** Takes what was chosen, on a phone, where the sheet then closes. */
  onDone: (prescription: Prescription) => void
  /** In the panel there is no Done: every change that can be stored goes to the draft at once. */
  onChange: (prescription: Prescription) => void
  /** Whether something typed cannot be stored, and would be lost on leaving it in the panel. */
  onInvalid: (invalid: boolean) => void
  onRemove: () => void
  exercises: Exercise[]
  /** Whether the Exercises to swap to are open: over the sheet, in the panel in its place. */
  swapping: boolean
  onSwapping: (swapping: boolean) => void
  /** Takes what was chosen along, with the Exercise to swap to. */
  onSwap: (prescription: Prescription, to: Exercise) => void
  onClose: () => void
  fallbackFocus: RefObject<HTMLButtonElement | null>
}) {
  const inPanel = useContext(InPanel)
  const [editingLadder, setEditingLadder] = useState(false)
  // Both parts of the Sets: of week 1, and of the later weeks of a Plan.
  const [{ sets, laterSets }, setPlannedSets] = useState<PlannedSets>(prescription)
  const setSets = (next: Range) => setPlannedSets((current) => ({ ...current, sets: next }))
  const [amount, setAmount] = useState(prescription.amount)
  const [progressHint, setProgressHint] = useState(prescription.progressHint ?? 'nearTop')
  const [name, setName] = useState(exercise.name)
  const unit = measureTypes[exercise.measureType].label.toLowerCase()
  const [addedWeightText, setAddedWeightText] = useState(() =>
    toRangeText(prescription.addedWeight),
  )
  const [restText, setRestText] = useState(() => toRangeText(prescription.rest))
  const [tempoText, setTempoText] = useState(prescription.tempo ?? '')
  // Taken when the sheet opens, so that the choice stays while a tempo is chosen.
  const [offersTensing] = useState(
    () => exercise.measureType === 'reps' && (pancake || prescription.tensing !== undefined),
  )
  const [speed, setSpeed] = useState<'tempo' | 'tensing'>(
    prescription.tensing ? 'tensing' : 'tempo',
  )
  const [tensing, setTensing] = useState(prescription.tensing ?? { tense: 5, relax: 5 })
  const usesTensing = offersTensing && speed === 'tensing'
  const ladder = exercise.ladder ?? []
  const [stepFrom, setStepFrom] = useState(() => stepEnds(ladder, prescription.step)[0]?.id ?? '')
  const [stepTo, setStepTo] = useState(() => stepEnds(ladder, prescription.step).at(-1)?.id ?? '')
  // Place on the ladder; -1 for an end left open, or one that was removed since it was chosen.
  const place = (id: string) => ladder.findIndex((step) => step.id === id)
  const chosen = [stepFrom, stepTo].filter((id) => place(id) >= 0)
  const usesAddedWeight = !exercise.noAddedWeight
  const addedWeight = readRange(addedWeightText)
  const rest = readRange(restText, { whole: true })
  const tempo = tempoText.trim()
  const tempoIsValid = /^\d{4}$/.test(tempo)
  const tempoWords = tempoIsValid ? describeTempo(tempo) : ''
  const tempoWordsId = useId()

  const problem =
    (!isValid(sets) && reversed('sets')) ||
    (!isValid(amount) && reversed(unit)) ||
    // Hidden, it never blocks storing.
    (usesAddedWeight &&
      addedWeight.problem &&
      describeProblem('added weight', addedWeight.problem)) ||
    (rest.problem && describeProblem('rest', rest.problem)) ||
    // Out of view, a tempo is not stored.
    (!usesTensing && tempo && !tempoIsValid && 'Give the tempo as four digits, such as 3010.') ||
    (chosen.length === 2 && place(stepFrom) > place(stepTo) && reversed('Progression step')) ||
    undefined

  const { error, save, saveEach } = useSave()

  const newName = name.trim()

  /** Stores a changed name. False when that is not possible. */
  const rename = async () => {
    if (!newName) return false
    if (newName === exercise.name) return true
    return save(() => renameExercise(exercise.id, newName))
  }

  const changedPrescription = () => {
    const changed: Prescription = { ...prescription, sets, amount }
    if (laterSets) changed.laterSets = laterSets
    // Left out rather than stored as empty. What is hidden and cannot be stored counts as not typed,
    // so the planned Added weight stays.
    if (!addedWeight.problem) delete changed.addedWeight
    delete changed.rest
    delete changed.tempo
    delete changed.step
    // Left out means near the top.
    delete changed.progressHint
    if (progressHint !== 'nearTop') changed.progressHint = progressHint
    // One chosen end makes a single step.
    if (chosen.length > 0) changed.step = { from: chosen[0]!, to: chosen.at(-1)! }
    if (addedWeight.range) changed.addedWeight = addedWeight.range
    if (rest.range) changed.rest = rest.range
    // Never both. Numbers that are not offered here stay, unless a tempo takes their place.
    if (offersTensing || tempo) delete changed.tensing
    if (usesTensing) changed.tensing = tensing
    else if (tempo) changed.tempo = tempo
    return changed
  }

  const turnAddedWeight = (uses: boolean) => {
    // What goes out of view and cannot be stored is dropped, so that it does not come back.
    if (!uses && addedWeight.problem) setAddedWeightText(toRangeText(prescription.addedWeight))
    void save(() => setUsesAddedWeight(exercise.id, uses))
  }

  /** Goes on, unless something cannot be stored. */
  const finish = async (then: () => void) => {
    if (problem || !(await rename())) return
    then()
  }

  const swap = (to: Exercise) => {
    // Closed first, so that the focus is back in this sheet before it makes way for the next one,
    // which then returns it to where this one did.
    flushSync(() => onSwapping(false))
    onSwap(changedPrescription(), to)
  }

  // In the panel the list takes the place of all of this.
  const replaced = inPanel && swapping

  const apply = useEffectEvent(() => onChange(changedPrescription()))
  useEffect(() => {
    if (inPanel && !problem) apply()
  }, [
    inPanel,
    problem,
    sets,
    laterSets,
    amount,
    progressHint,
    addedWeightText,
    restText,
    tempoText,
    speed,
    tensing,
    stepFrom,
    stepTo,
  ])

  const invalid = problem !== undefined || !newName
  const report = useEffectEvent(onInvalid)
  useEffect(() => {
    report(invalid)
    return () => report(false)
  }, [invalid])

  const sheet = (
    <Sheet
      title={exercise.name}
      onClose={inPanel ? undefined : onClose}
      fallbackFocus={fallbackFocus}
    >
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
            // No Done here to store a typed name with.
            onBlur={() => inPanel && void rename()}
          />
        </div>
        <IconButton type="submit" name="Rename" Icon={Pencil} />
      </form>

      {!newName && <Alert>Give the exercise a name.</Alert>}
      {error && <Alert>{error}</Alert>}

      {!inPanel && (
        <IconButton
          name="Progression steps"
          shape="wide"
          Icon={Footprints}
          onClick={() => setEditingLadder(true)}
        />
      )}

      {plan ? (
        <SetsPerWeek
          planned={{ sets, ...(laterSets && { laterSets }) }}
          weeks={plan.weeks}
          currentWeek={plan.currentWeek}
          onChange={setPlannedSets}
        />
      ) : (
        <RangeSteppers label="sets" range={sets} onChange={setSets} />
      )}
      <RangeSteppers label={unit} range={amount} onChange={setAmount} />
      <HintChoice
        value={progressHint}
        range={amount}
        measureType={exercise.measureType}
        onChange={setProgressHint}
      />
      {ladder.length > 0 && (
        <RangeFieldset
          legend="Progression step"
          from={<StepSelect end="from" ladder={ladder} value={stepFrom} onChange={setStepFrom} />}
          to={<StepSelect end="to" ladder={ladder} value={stepTo} onChange={setStepTo} />}
        />
      )}
      {/* Of the Exercise, not of this Prescription: stored at once, like the ladder. */}
      <Switch label="Uses added weight" checked={usesAddedWeight} onChange={turnAddedWeight} />
      {usesAddedWeight && (
        <AmountRange
          legend="Added weight (kg)"
          label="added weight"
          step={0.5}
          text={addedWeightText}
          onChange={setAddedWeightText}
        />
      )}
      {/* Of the Exercise too. */}
      {usesAddedWeight && (
        <WeightIncrement
          kg={incrementOf(exercise)}
          onChange={(kg) => void saveEach(() => setWeightIncrement(exercise.id, kg))}
        />
      )}
      <AmountRange
        legend="Rest (s)"
        label="rest"
        step={15}
        text={restText}
        onChange={setRestText}
      />
      {offersTensing && (
        <ChoiceGroup
          legend="Speed of each rep"
          choices={[
            { value: 'tempo', label: 'Tempo' },
            { value: 'tensing', label: 'Tense and relax' },
          ]}
          value={speed}
          onChange={setSpeed}
        />
      )}
      {usesTensing ? (
        <TensingSteppers word={tenseWordOf(exercise)} tensing={tensing} onChange={setTensing} />
      ) : (
        <div className="flex flex-col gap-1">
          <TextField
            label="Tempo"
            inputMode="numeric"
            value={tempoText}
            onChange={(event) => setTempoText(event.target.value)}
            aria-describedby={tempoWords ? tempoWordsId : undefined}
          />
          {tempoWords && (
            <p id={tempoWordsId} className="text-muted">
              {tempoWords}
            </p>
          )}
        </div>
      )}
      {problem && <Alert>{problem}</Alert>}

      <div className="flex gap-2">
        <IconButton name="Remove from routine" Icon={Trash2} variant="danger" onClick={onRemove} />
        <IconButton
          name={`Swap ${exercise.name}`}
          Icon={ArrowLeftRight}
          aria-disabled={invalid}
          onClick={() => void finish(() => onSwapping(true))}
        />
        {!inPanel && (
          <IconButton
            name="Done"
            shape="wide"
            Icon={Check}
            variant="primary"
            className="flex-1"
            // Not `disabled`: it stays focusable, so that it can be found and explained.
            aria-disabled={invalid}
            onClick={() => void finish(() => onDone(changedPrescription()))}
          />
        )}
      </div>
    </Sheet>
  )

  return (
    <>
      {!replaced && sheet}
      {/* In the panel the ladder stands below. Used there, it stays open below 1024 px. */}
      <div className="contents" onFocus={() => inPanel && setEditingLadder(true)}>
        {!replaced && (inPanel || editingLadder) && (
          <LadderSheet
            exercise={exercise}
            draftStepIds={new Set([...draftStepIds, ...chosen])}
            onClose={inPanel ? undefined : () => setEditingLadder(false)}
          />
        )}
      </div>
      {swapping && (
        <AddExerciseSheet
          title={`Swap ${exercise.name}`}
          exercises={exercises.filter((each) => each.id !== exercise.id)}
          onPick={swap}
          onClose={() => onSwapping(false)}
        />
      )}
    </>
  )
}

function StepSelect({
  end,
  ladder,
  value,
  onChange,
}: {
  end: 'from' | 'to'
  ladder: ProgressionStep[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="min-w-28 flex-1">
      <SelectField
        label={`Progression step ${end}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">–</option>
        {ladder.map((step) => (
          <option key={step.id} value={step.id}>
            {step.name}
          </option>
        ))}
      </SelectField>
    </div>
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

/** The seconds of tensing and of relaxing, from 1 to 60. */
function TensingSteppers({
  word,
  tensing,
  onChange,
}: {
  /** What the tensing is called. */
  word: string
  tensing: NonNullable<Prescription['tensing']>
  onChange: (tensing: NonNullable<Prescription['tensing']>) => void
}) {
  const part = (key: 'tense' | 'relax', name: string) => (
    <fieldset>
      <legend className="mb-1 text-muted">{capitalize(name)} (s)</legend>
      <Stepper
        label={`${name} seconds`}
        value={tensing[key]}
        min={1}
        max={60}
        onChange={(value) => onChange({ ...tensing, [key]: value })}
      />
    </fieldset>
  )
  return (
    <div className="flex flex-wrap justify-between gap-2">
      {part('tense', word)}
      {part('relax', 'relax')}
    </div>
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
