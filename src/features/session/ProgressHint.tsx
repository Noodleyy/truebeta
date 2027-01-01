import { clsx } from 'clsx'
import { Check, TrendingDown, TrendingUp, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, IconButton } from '../../ui/Button.tsx'
import type { ShownHint } from './useProgressHint.ts'

/**
 * The button of the step or the Added weight, with the hint as its second half. It wraps the button
 * also without one, so that the button stays the same one when the hint comes or goes.
 */
export function HintedButton({
  offer,
  children,
}: {
  offer: ShownHint['offer']
  children: ReactNode
}) {
  return (
    <div
      className={
        offer
          ? 'flex max-w-full min-w-0 items-center rounded-hold-wide border-2 border-dashed border-routine-line p-0.5'
          : 'contents'
      }
    >
      {children}
      {offer && (
        <Button
          name={offer.action}
          Icon={offer.direction === 'up' ? TrendingUp : TrendingDown}
          variant="quiet"
          shape="wide"
          className="min-w-0 shrink! px-3"
          onClick={() => void offer.accept()}
        >
          <span className="min-w-0 break-words">{offer.target}</span>
        </Button>
      )}
    </div>
  )
}

/** With nothing to suggest there is nothing to tap. */
export function TimeToMakeItHarder() {
  return (
    <p className="flex min-h-12 items-center gap-2 rounded-hold-wide border-2 border-dashed border-routine-line px-3 font-bold">
      <TrendingUp aria-hidden className="size-6 shrink-0" />
      Time to make it harder
    </p>
  )
}

export function BackButton({ accepted }: { accepted: NonNullable<ShownHint['accepted']> }) {
  return (
    <IconButton
      name={accepted.back}
      Icon={Undo2}
      variant="quiet"
      onClick={() => void accepted.undo()}
    />
  )
}

/** Why there is a hint, or what was just accepted and the way back. */
export function HintLine({
  hint: { reason, accepted },
  resting,
  compact,
}: {
  hint: ShownHint
  resting: boolean
  /** While resting and on a short screen: the way back is in the row of the other buttons. */
  compact: boolean
}) {
  const why = resting ? undefined : reason
  const shown = compact ? undefined : accepted
  return (
    <div
      data-log={why || shown ? 'hint' : undefined}
      className={clsx(
        why && '-mt-2 text-center text-sm text-muted',
        shown && 'flex items-center justify-center gap-2 text-muted',
        !why && !shown && 'sr-only',
      )}
    >
      {shown && <Check aria-hidden className="size-5 shrink-0" />}
      {/* Always there, so that a screen reader hears what comes into it. */}
      <p aria-live="polite">{accepted?.text}</p>
      {why && <p>{why}</p>}
      {shown && <BackButton accepted={shown} />}
    </div>
  )
}
