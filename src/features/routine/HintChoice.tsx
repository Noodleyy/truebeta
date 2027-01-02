import { useProgressHintsSwitch } from '../../data/progressHintsSwitch.ts'
import type { MeasureType } from '../../data/exercises.ts'
import { leastInUpperHalf } from '../../data/progressHint.ts'
import type { Prescription, Range } from '../../data/routines.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { RadioRows } from '../../ui/RadioRows.tsx'

type Choice = NonNullable<Prescription['progressHint']>

const names: Record<Choice, string> = {
  nearTop: 'Near the top',
  everySet: 'Every set at the top',
  off: 'Off',
  deeperFirst: 'Deeper first',
}

/** Deeper first is not offered yet. */
const offered: Choice[] = ['nearTop', 'everySet', 'off']

/** When the app says to go up, with the numbers of the range. */
function explain(choice: Choice, { min, max }: Range, measureType: MeasureType) {
  if (choice === 'off') return 'No hints for this exercise in this routine.'
  const unit = measureType === 'seconds' ? ' s' : ''
  // While it is being changed the range can end below its start.
  const range = { min: Math.min(min, max), max }
  if (choice === 'everySet' || range.min === range.max)
    return `Go up after ${max}${unit} in every set, twice in a row.`
  return `Go up after one set of ${max}${unit} and the others at least ${leastInUpperHalf(range)}${unit}, twice in a row.`
}

/** The choice of a Prescription for its Progress hint, behind one row that says which it is. */
export function HintChoice({
  value,
  range,
  measureType,
  onChange,
}: {
  value: Choice
  range: Range
  measureType: MeasureType
  onChange: (choice: Choice) => void
}) {
  const [on] = useProgressHintsSwitch()
  return (
    <Disclosure
      summary={
        <span className="flex flex-1 flex-wrap justify-between gap-x-3 py-1">
          <span className="font-normal">Progress hint</span>
          <span className="text-text">{on ? names[value] : 'Off in Settings'}</span>
        </span>
      }
    >
      <div className="p-2">
        <RadioRows
          legend="When to hint"
          choices={offered.map((key) => ({
            key,
            label: (
              <span className="flex min-w-0 flex-col">
                <span className="font-bold">{names[key]}</span>
                <span className="text-sm text-muted">{explain(key, range, measureType)}</span>
              </span>
            ),
          }))}
          value={value}
          onChange={(key) => onChange(key as Choice)}
        />
      </div>
    </Disclosure>
  )
}
