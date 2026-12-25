import { Minus, Plus } from 'lucide-react'
import { IconButton } from '../../ui/Button.tsx'
import { NumberField } from '../../ui/NumberField.tsx'

/**
 * The number of the Set on screen, typed or changed with minus and plus. The Hold timer belongs
 * here: it fills in this number.
 */
export function ValueEntry({
  label,
  text,
  value,
  suggestion,
  onChange,
  compact,
}: {
  /** The label of the Measure type. */
  label: string
  text: string
  /** What `text` says, if it is a number that can be logged. */
  value: number | undefined
  /** Where minus and plus start from when it is not. */
  suggestion: number
  onChange: (text: string) => void
  /** Smaller, while the Rest timer is the focus. */
  compact: boolean
}) {
  return (
    <>
      <div className="flex items-center justify-center gap-2">
        <IconButton
          name={`Decrease ${label.toLowerCase()}`}
          Icon={Minus}
          onClick={() => onChange(String(Math.max(1, (value ?? suggestion) - 1)))}
        />
        <NumberField
          label={label}
          value={text}
          compact={compact}
          onChange={(event) => onChange(event.target.value)}
        />
        <IconButton
          name={`Increase ${label.toLowerCase()}`}
          Icon={Plus}
          onClick={() => onChange(String((value ?? suggestion) + 1))}
        />
      </div>
      {/* The field's own name says it to a screen reader. */}
      {!compact && (
        <p aria-hidden className="-mt-3 text-muted">
          {label.toLowerCase()}
        </p>
      )}
    </>
  )
}
