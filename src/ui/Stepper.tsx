import { Minus, Plus } from 'lucide-react'
import { capitalize } from './capitalize.ts'
import { IconButton } from './Button.tsx'

/** A whole number set with minus and plus. */
export function Stepper({
  label,
  value,
  min,
  max = Infinity,
  text = `${value}`,
  onChange,
}: {
  /** Lower case, such as "sets from". */
  label: string
  value: number
  min: number
  max?: number
  /** What it shows, when that is more than the number, such as a range. */
  text?: string
  onChange: (value: number) => void
}) {
  return (
    <div className="flex items-center gap-1">
      <IconButton
        name={`Decrease ${label}`}
        Icon={Minus}
        onClick={() => onChange(Math.max(min, value - 1))}
      />
      <output
        aria-label={capitalize(label)}
        className="min-w-10 text-center text-xl font-bold tabular-nums"
      >
        {text}
      </output>
      <IconButton
        name={`Increase ${label}`}
        Icon={Plus}
        onClick={() => onChange(Math.min(max, value + 1))}
      />
    </div>
  )
}
