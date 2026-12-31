/* eslint-disable */
// PROTOTYPE for ticket 138, throwaway. Setting the Progress hint: per Prescription, per Exercise and for all.
import { clsx } from 'clsx'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { Exercise } from '../data/exercises.ts'
import type { Prescription, Range } from '../data/routines.ts'
import { Alert } from '../ui/Alert.tsx'
import { parseAmount } from '../ui/amount.ts'
import { AmountField } from '../ui/AmountField.tsx'
import { cardClass } from '../ui/cardClass.ts'
import { SelectField } from '../ui/SelectField.tsx'
import { Switch } from '../ui/Switch.tsx'
import { kgOf, set, useHintRules, useHints, type Mode } from './state.ts'
import { example, modeNames } from './words.ts'

const modes: Mode[] = ['near', 'every', 'off']

/** Beside the range that it is about. The example follows what is chosen there. */
export function HintSetting({
  prescription,
  exercise,
  amount,
}: {
  prescription: Prescription
  exercise: Exercise
  amount: Range
}) {
  const s = useHints()
  const rules = useHintRules()
  if (!rules) return null
  const mode = rules.modeOf(prescription)
  const choose = (next: Mode) => set({ modes: { ...s.modes, [prescription.id]: next } })
  const seconds = exercise.measureType === 'seconds'
  const range = amount.min <= amount.max ? amount : { min: amount.max, max: amount.max }
  const line = (
    <p className="mt-1 text-sm text-muted">
      {s.on ? example(mode, range, seconds) : 'Progress hints are off in Settings.'}
    </p>
  )
  const radio = (each: Mode, className: string, explain: boolean) => (
    <label
      key={each}
      className={clsx(
        'flex cursor-pointer rounded-hold-wide border-2 border-edge has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent',
        className,
      )}
    >
      <input
        type="radio"
        name={`hint-${prescription.id}`}
        checked={mode === each}
        onChange={() => choose(each)}
        className="accent-accent"
      />
      <span className="flex flex-col">
        <span className="font-bold">{modeNames[each]}</span>
        {explain && <span className="text-sm text-muted">{example(each, range, seconds)}</span>}
      </span>
    </label>
  )
  if (s.variant.set === 'A')
    return (
      <fieldset>
        <legend className="mb-1 text-muted">Progress hint</legend>
        <div className="flex gap-2">
          {modes.map((each) =>
            radio(
              each,
              'min-h-18 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-sm leading-tight',
              false,
            ),
          )}
        </div>
        {line}
      </fieldset>
    )
  if (s.variant.set === 'B')
    return (
      <div>
        <p className="mb-1 text-muted">Progress hint</p>
        <SelectField
          label="Progress hint"
          value={mode}
          onChange={(event) => choose(event.target.value as Mode)}
        >
          {modes.map((each) => (
            <option key={each} value={each}>
              {modeNames[each]}
            </option>
          ))}
        </SelectField>
        {line}
      </div>
    )
  return (
    <details className="group rounded-hold-wide border border-edge">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-[inherit] px-3">
        <ChevronRight aria-hidden className="size-5 group-open:rotate-90" />
        <span className="flex-1 text-muted">Progress hint</span>
        <span className="font-bold">{s.on ? modeNames[mode] : 'Off in Settings'}</span>
      </summary>
      <div className="flex flex-col gap-2 p-2">
        {modes.map((each) => radio(each, 'min-h-14 items-center gap-3 px-3 py-2', true))}
      </div>
    </details>
  )
}

/** Of the Exercise: what one step up or down in weight is. */
export function WeightStep({ exercise }: { exercise: Exercise }) {
  const s = useHints()
  const [text, setText] = useState(String(kgOf(s, exercise.id)))
  const value = parseAmount(text)
  const wrong = !value || Number.isNaN(value)
  return (
    <fieldset>
      <legend className="mb-1 text-muted">Go up or down by (kg)</legend>
      <AmountField
        label="weight to go up or down by"
        text={text}
        step={0.5}
        onChange={(next) => {
          setText(next)
          const kg = parseAmount(next)
          if (kg) set({ kg: { ...s.kg, [exercise.id]: kg } })
        }}
      />
      {wrong && <Alert>Give a weight above 0.</Alert>}
    </fieldset>
  )
}

export function HintSwitch() {
  const { on } = useHints()
  return (
    <Switch
      className={cardClass()}
      label="Progress hints"
      explanation="Says when it is time to go up, or to go a bit easier. You always choose yourself."
      checked={on}
      onChange={(next) => set({ on: next })}
    />
  )
}
