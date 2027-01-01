import { clsx } from 'clsx'
import { buttonClass } from './buttonClass.ts'

/**
 * A row of buttons of which one is pressed, to narrow down what is shown below. Buttons, not radios:
 * choosing is at once. They wrap when they do not fit.
 */
export function FilterChoices({
  legend,
  choices,
  value,
  onChange,
}: {
  legend: string
  /** Each is its own word on the button. */
  choices: readonly string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">{legend}</legend>
      {choices.map((choice) => (
        <button
          key={choice}
          type="button"
          aria-pressed={choice === value}
          className={clsx(
            buttonClass(choice === value ? 'primary' : 'secondary', 'wide'),
            'border-4 px-4',
            // Not by colour alone.
            choice === value ? 'border-text' : 'border-transparent',
          )}
          onClick={() => onChange(choice)}
        >
          {choice}
        </button>
      ))}
    </fieldset>
  )
}
