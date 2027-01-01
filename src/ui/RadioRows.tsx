import { useId, type ReactNode, type Ref } from 'react'

/** Radio buttons below each other, each a row that shows more than its word. */
export function RadioRows({
  legend,
  choices,
  value,
  onChange,
  focusRef,
}: {
  legend: string
  choices: readonly { key: string; label: ReactNode }[]
  /** The key of the chosen one. */
  value: string
  onChange: (key: string) => void
  /** For the radio of the first choice. */
  focusRef?: Ref<HTMLInputElement>
}) {
  const name = useId()
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{legend}</legend>
      {choices.map(({ key, label }, at) => (
        <label
          key={key}
          className="flex min-h-14 cursor-pointer items-center gap-3 rounded-hold-wide border-2 border-edge px-4 py-2 has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            ref={at === 0 ? focusRef : undefined}
            type="radio"
            name={name}
            checked={key === value}
            onChange={() => onChange(key)}
            className="accent-accent"
          />
          {label}
        </label>
      ))}
    </fieldset>
  )
}
