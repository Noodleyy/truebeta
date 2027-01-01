import { useId } from 'react'

/** Radio buttons with their word only, side by side, wrapping where they do not fit. */
export function RadioPills({
  legend,
  choices,
  value,
  onChange,
}: {
  /** Says what to pick, and is seen. */
  legend: string
  choices: readonly string[]
  value: string | undefined
  onChange: (value: string) => void
}) {
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-2">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <label
            key={choice}
            className="flex min-h-11 cursor-pointer items-center rounded-hold-wide border-2 border-edge px-3 font-bold break-words has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              checked={value === choice}
              onChange={() => onChange(choice)}
              className="sr-only"
            />
            {choice}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
