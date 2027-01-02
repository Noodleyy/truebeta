/** A few large checkboxes side by side, of which any number is ticked. */
export function CheckPills<T extends string>({
  legend,
  choices,
  ticked,
  onChange,
}: {
  legend: string
  choices: readonly { value: T; label: string }[]
  ticked: readonly T[]
  onChange: (value: T, on: boolean) => void
}) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">{legend}</legend>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className="flex min-h-12 cursor-pointer items-center gap-2 rounded-hold-wide border-2 border-edge px-3 font-bold has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
        >
          <input
            type="checkbox"
            checked={ticked.includes(choice.value)}
            onChange={(event) => onChange(choice.value, event.target.checked)}
            className="size-5 accent-accent"
          />
          {choice.label}
        </label>
      ))}
    </fieldset>
  )
}
