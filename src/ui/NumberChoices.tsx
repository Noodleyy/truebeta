import { clsx } from 'clsx'
import { buttonClass } from './buttonClass.ts'

/**
 * A grid of numbers to choose one from. Buttons, not radios: choosing is at once, which arrow keys
 * on radios would do for every number they pass.
 */
export function NumberChoices({
  legend,
  values,
  value,
  onChoose,
}: {
  legend: string
  values: readonly number[]
  value: number | undefined
  onChoose: (value: number) => void
}) {
  return (
    <fieldset className="grid grid-cols-5 gap-2">
      <legend className="sr-only">{legend}</legend>
      {values.map((each) => (
        <button
          key={each}
          type="button"
          aria-pressed={each === value}
          className={clsx(
            buttonClass(each === value ? 'primary' : 'secondary'),
            'text-xl tabular-nums',
            // Not by colour alone.
            each === value && 'border-4 border-text',
          )}
          onClick={() => onChoose(each)}
        >
          {each}
        </button>
      ))}
    </fieldset>
  )
}
