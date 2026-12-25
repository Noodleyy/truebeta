import { Minus, Plus } from 'lucide-react'
import { capitalize } from './capitalize.ts'
import { stepAmount } from './amount.ts'
import { IconButton } from './Button.tsx'

/** An amount that may be left empty, typed or changed with minus and plus. */
export function AmountField({
  label,
  text,
  step,
  onChange,
}: {
  /** Lower case, such as "rest from". */
  label: string
  text: string
  step: number
  onChange: (text: string) => void
}) {
  return (
    <div className="flex items-center gap-1">
      <IconButton
        name={`Decrease ${label}`}
        Icon={Minus}
        onClick={() => onChange(stepAmount(text, -step))}
      />
      <input
        type="text"
        // Whole steps need no decimal key.
        inputMode={Number.isInteger(step) ? 'numeric' : 'decimal'}
        autoComplete="off"
        aria-label={capitalize(label)}
        placeholder="–"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-12 w-16 min-w-0 rounded-hold-wide border border-edge bg-card text-center text-xl font-bold text-text tabular-nums"
      />
      <IconButton
        name={`Increase ${label}`}
        Icon={Plus}
        onClick={() => onChange(stepAmount(text, step))}
      />
    </div>
  )
}
