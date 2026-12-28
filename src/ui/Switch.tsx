import { clsx } from 'clsx'
import { useId } from 'react'

/**
 * A setting that is on or off, as a row with its label and an optional line of explanation. A native
 * checkbox with the role `switch`: a tap anywhere in the row turns it.
 */
export function Switch({
  label,
  explanation,
  checked,
  onChange,
  className,
}: {
  label: string
  explanation?: string
  checked: boolean
  onChange: (checked: boolean) => void
  /** Such as `cardClass()` where the row is a card of its own, so that its shade has its shape. */
  className?: string
}) {
  const labelId = useId()
  const explanationId = useId()
  return (
    <label
      className={clsx('flex min-h-14 items-center gap-3 rounded-hold-wide px-4 py-3', className)}
    >
      <span className="flex flex-1 flex-col">
        <span id={labelId} className="font-bold">
          {label}
        </span>
        {explanation && (
          <span id={explanationId} className="text-muted">
            {explanation}
          </span>
        )}
      </span>
      {/* The knob is a border, not a background, so it survives forced colours. Its side shows the
          state without colour. */}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-labelledby={labelId}
        aria-describedby={explanation ? explanationId : undefined}
        className="flex h-7 w-12 shrink-0 appearance-none items-center rounded-full border-2 border-edge bg-fill px-0.5 outline-offset-2 before:rounded-full before:border-[0.625rem] before:border-edge checked:border-accent checked:bg-accent checked:before:ml-auto checked:before:border-on-accent"
      />
    </label>
  )
}
