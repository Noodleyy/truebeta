import { clsx } from 'clsx'
import { Check, Minus, Plus, Timer } from 'lucide-react'
import type { Ref } from 'react'
import { Button, IconButton } from '../../ui/Button.tsx'
import { NumberField } from '../../ui/NumberField.tsx'
import { shortcutTarget } from './shortcutTarget.ts'
import { stepped } from './suggestion.ts'

/**
 * The number of the Set on screen, typed or changed with minus and plus. For Hold time, the button
 * of the Hold timer, which counts to this number and fills it in.
 */
export function ValueEntry({
  label,
  text,
  value,
  suggestion,
  onChange,
  compact,
  holdBeside,
  holdTimer,
  holdButtonRef,
}: {
  /** The label of the Measure type. */
  label: string
  text: string
  /** What `text` says, if it is a number that can be logged. */
  value: number | undefined
  /** Where minus and plus start from when it is not. */
  suggestion: number
  onChange: (text: string) => void
  /** Smaller, while the Rest timer is the focus. */
  compact: boolean
  /** The button of the Hold timer beside the number, not below it. */
  holdBeside: boolean
  /** Only with Hold time as the Measure type. */
  holdTimer:
    | {
        onStart: () => void
        /** The time that was measured past the target, until it is used. */
        measured: number | undefined
        onUseMeasured: () => void
      }
    | undefined
  holdButtonRef: Ref<HTMLButtonElement>
}) {
  const start = holdTimer && (
    <IconButton
      ref={holdButtonRef}
      name="Start hold timer"
      Icon={Timer}
      shape="wide"
      className="border-2 border-routine-line px-4"
      onClick={holdTimer.onStart}
      // Not `disabled`, like the check button: there is nothing to count to.
      aria-disabled={value === undefined}
    />
  )
  const measured = holdTimer?.measured
  return (
    <>
      <div
        data-log="value"
        className={clsx(
          'flex items-center justify-center gap-2',
          // The large number gives way on a narrow phone, down to 6rem. Then the row wraps, as it
          // has to with larger text.
          holdBeside &&
            !compact &&
            'flex-wrap [&>input]:max-w-36 [&>input]:flex-1 [&>input]:basis-24',
        )}
      >
        <IconButton
          name={`Decrease ${label.toLowerCase()}`}
          Icon={Minus}
          onClick={() => onChange(stepped(value, suggestion, -1))}
        />
        <NumberField
          {...shortcutTarget('number')}
          label={label}
          value={text}
          compact={compact}
          onChange={(event) => onChange(event.target.value)}
        />
        <IconButton
          name={`Increase ${label.toLowerCase()}`}
          Icon={Plus}
          onClick={() => onChange(stepped(value, suggestion, 1))}
        />
        {/* While resting and on a short phone, so that the check button stays in view. */}
        {holdBeside && start}
      </div>
      {((!holdBeside && start) || measured !== undefined) && (
        <div data-log="hold" className="flex flex-wrap justify-center gap-2">
          {!holdBeside && start}
          {measured !== undefined && (
            <Button
              name={`Measured ${measured} s`}
              Icon={Check}
              shape="wide"
              className="border-2 border-dashed border-routine-line px-4"
              onClick={holdTimer?.onUseMeasured}
            >
              Measured {measured} s
            </Button>
          )}
        </div>
      )}
    </>
  )
}
