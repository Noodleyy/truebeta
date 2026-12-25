import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'

/** A few large radio buttons side by side. */
export function ChoiceGroup<T extends string>({
  legend,
  choices,
  value,
  onChange,
}: {
  legend: string
  choices: readonly { value: T; label: string; Icon: LucideIcon }[]
  value: T
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <fieldset className="flex gap-2">
      <legend className="sr-only">{legend}</legend>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className="flex min-h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-hold-wide border-2 border-edge font-bold has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name={name}
            checked={value === choice.value}
            onChange={() => onChange(choice.value)}
            className="accent-accent"
          />
          <choice.Icon aria-hidden className="size-6" />
          {choice.label}
        </label>
      ))}
    </fieldset>
  )
}
