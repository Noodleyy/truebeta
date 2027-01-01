import { useId, type ReactNode, type Ref } from 'react'

/** Radio buttons below each other, each a row that shows more than its word. */
export function RadioRows<T>({
  legend,
  choices,
  isChosen,
  onChange,
  focusRef,
}: {
  legend: string
  choices: readonly { key: string; value: T; label: ReactNode }[]
  isChosen: (value: T) => boolean
  onChange: (value: T) => void
  /** For the radio of the first choice. */
  focusRef?: Ref<HTMLInputElement>
}) {
  const name = useId()
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{legend}</legend>
      {choices.map(({ key, value, label }, at) => (
        <label
          key={key}
          className="flex min-h-14 cursor-pointer items-center gap-3 rounded-hold-wide border-2 border-edge px-4 py-2 has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            ref={at === 0 ? focusRef : undefined}
            type="radio"
            name={name}
            checked={isChosen(value)}
            onChange={() => onChange(value)}
            className="accent-accent"
          />
          {label}
        </label>
      ))}
    </fieldset>
  )
}
