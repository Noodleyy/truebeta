import { useId, type ReactNode } from 'react'

/** Radio buttons that show as what they choose. What a choice shows also holds its name. */
export function SwatchGroup<T extends string | number>({
  legend,
  values,
  value,
  onChange,
  children,
}: {
  legend: string
  values: readonly T[]
  value: T
  onChange: (value: T) => void
  children: (value: T, selected: boolean) => ReactNode
}) {
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-2 text-muted">{legend}</legend>
      <div className="grid grid-cols-3 justify-items-center gap-3">
        {values.map((each) => (
          <label
            key={each}
            className="cursor-pointer rounded-hold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              checked={value === each}
              onChange={() => onChange(each)}
              className="sr-only"
            />
            {children(each, value === each)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
