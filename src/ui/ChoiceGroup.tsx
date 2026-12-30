import clsx from 'clsx'
import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'

/** A few large radio buttons side by side. */
export function ChoiceGroup<T extends string>({
  legend,
  choices,
  value,
  onChange,
  stacked = false,
  showLegend = false,
}: {
  legend: string
  choices: readonly { value: T; label: string; Icon?: LucideIcon }[]
  value: T
  onChange: (value: T) => void
  /** Icon above the word, so that three fit side by side on a phone. */
  stacked?: boolean
  /** Where the choices need words to say what they are. */
  showLegend?: boolean
}) {
  const name = useId()
  return (
    <fieldset className="flex gap-2">
      <legend className={showLegend ? 'mb-1 text-muted' : 'sr-only'}>{legend}</legend>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className={clsx(
            'flex min-h-14 flex-1 cursor-pointer items-center justify-center rounded-hold-wide border-2 border-edge font-bold has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent',
            stacked ? 'flex-col gap-1 py-2' : 'gap-2',
          )}
        >
          <input
            type="radio"
            name={name}
            checked={value === choice.value}
            onChange={() => onChange(choice.value)}
            className="accent-accent"
          />
          {choice.Icon && <choice.Icon aria-hidden className="size-6" />}
          {choice.label}
        </label>
      ))}
    </fieldset>
  )
}
