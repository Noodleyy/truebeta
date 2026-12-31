/* eslint-disable */
// PROTOTYPE for ticket 138, throwaway. The Progress hint on the logging screen, in three ways.
import { clsx } from 'clsx'
import { ArrowRight, Check, TrendingDown, TrendingUp, Undo2, X } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { setAddedWeight, setStep, type SessionExercise } from '../data/sessions.ts'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { describeValues } from '../domain-ui/measureTypes.ts'
import { transitionWithin } from '../ui/motion.ts'
import type { Hint } from './rules.ts'
import { accept, putOff, useHints } from './state.ts'
import { action, reason, target, title } from './words.ts'

export interface LogHintProps {
  sessionId: string
  current: SessionExercise
  hint: Hint
  resting: boolean
  /** Also on a short phone. */
  tight?: boolean
  checkButton: RefObject<HTMLButtonElement | null>
}

async function goTo(
  sessionId: string,
  id: string,
  to: { step?: string | undefined; weight: number },
) {
  if (to.step) await setStep(sessionId, id, to.step)
  await setAddedWeight(sessionId, id, to.weight || undefined)
}
function useAnswers({ sessionId, current, hint, checkButton }: LogHintProps) {
  const focusCheck = () => setTimeout(() => checkButton.current?.focus({ preventScroll: true }), 60)
  return {
    take: () => {
      void transitionWithin('set', async () => {
        await goTo(sessionId, current.id, {
          step: hint.step?.id ?? hint.from.step,
          weight: hint.weight ?? hint.from.weight,
        })
        accept(current.id, hint)
      }).then(focusCheck)
    },
    undo: () => {
      void transitionWithin('set', async () => {
        await goTo(sessionId, current.id, hint.from)
        accept(current.id, undefined)
      }).then(focusCheck)
    },
    leave: () => {
      void transitionWithin('rest-end', () => putOff(current.id)).then(focusCheck)
    },
  }
}

export const Arrow = ({ up, className = 'size-6' }: { up: boolean; className?: string }) => {
  const Icon = up ? TrendingUp : TrendingDown
  return <Icon aria-hidden className={clsx('shrink-0', className)} />
}

/** What was just accepted, with the way back. Until a Set is logged. */
export function Accepted(props: LogHintProps) {
  const { undo } = useAnswers(props)
  return (
    <div data-log="hint" className="flex items-center justify-center gap-2 text-muted">
      <p role="status" className={props.tight ? 'sr-only' : 'flex items-center gap-2'}>
        <Check aria-hidden className="size-5 shrink-0" />
        {props.hint.up ? 'Up' : 'Down'} to {target(props.hint)}, from{' '}
        {describeValues([props.hint.amount.min], props.hint.measureType)}
      </p>
      <IconButton
        name={`Back to ${props.hint.fromName}`}
        Icon={Undo2}
        variant="quiet"
        onClick={undo}
      />
    </div>
  )
}

/** A: a card above the buttons. While resting and on a short phone it is one row. */
export function CardHint(props: LogHintProps) {
  const { hint, tight: resting = false } = props
  const { take, leave } = useAnswers(props)
  const sure = target(hint) !== undefined
  return (
    <Card
      as="section"
      aria-label="Progress hint"
      data-log="hint"
      className={clsx(
        'flex flex-col border-2 border-dashed border-routine-line',
        resting ? 'p-1.5 pl-4' : 'gap-2 p-3',
      )}
    >
      <div className={clsx('flex items-center gap-3', resting && sure && 'hidden')}>
        <Arrow up={hint.up} />
        <div className="min-w-0 flex-1">
          <p className="font-bold">{title(hint)}</p>
          <p className="text-sm text-muted">{reason(hint)}</p>
        </div>
        {!sure && <IconButton name="Not now" Icon={X} variant="quiet" onClick={leave} />}
      </div>
      {sure && (
        <div className="flex items-center gap-2">
          {resting && <Arrow up={hint.up} />}
          <Button
            name={action(hint)}
            Icon={ArrowRight}
            shape="wide"
            className="min-w-0 flex-1 shrink! px-4"
            onClick={take}
          >
            <span className="min-w-0 break-words">{action(hint)}</span>
          </Button>
          <IconButton name="Not now" Icon={X} variant="quiet" onClick={leave} />
        </div>
      )}
    </Card>
  )
}

/** B: a second half on the button of the step or the weight. Leaving it alone is putting it off. */
export function ButtonHint(props: LogHintProps & { children: ReactNode }) {
  const { hint, children } = props
  const { take } = useAnswers(props)
  if (target(hint) === undefined)
    return (
      <p className="flex min-h-12 items-center gap-2 rounded-hold-wide border-2 border-dashed border-routine-line px-3 font-bold">
        <Arrow up={hint.up} />
        {title(hint)}
      </p>
    )
  return (
    <div className="flex min-w-0 items-center rounded-3xl border-2 border-dashed border-routine-line p-0.5">
      {children}
      <Button
        name={action(hint)}
        Icon={hint.up ? TrendingUp : TrendingDown}
        variant="quiet"
        shape="wide"
        className="min-w-0 shrink! px-3"
        onClick={take}
      >
        <span className="min-w-0 break-words">{target(hint)}</span>
      </Button>
    </div>
  )
}
export const ButtonReason = ({ hint }: { hint: Hint }) => (
  <p data-log="hint" className="-mt-2 text-center text-sm text-muted">
    {reason(hint)}
  </p>
)

/** C: first the choice, in place of the number, the Sets and the check button. */
export function QuestionHint(props: LogHintProps) {
  const { hint, resting } = props
  const { take, leave } = useAnswers(props)
  const to = target(hint)
  const big = clsx(
    'flex w-full cursor-pointer flex-col items-center justify-center rounded-hold-wide px-4 font-bold',
    resting ? 'min-h-20' : 'min-h-28',
  )
  return (
    <section
      data-log="hint"
      aria-label="Progress hint"
      className="flex flex-1 flex-col justify-center gap-4 text-center"
    >
      <div>
        <h2 className="flex items-center justify-center gap-2 text-2xl font-bold">
          <Arrow up={hint.up} className="size-7" />
          {title(hint)}
        </h2>
        <p className="text-muted">{reason(hint)}</p>
      </div>
      <div className="flex flex-col gap-3 lg:flex-row">
        {to && (
          <button type="button" onClick={take} className={clsx(big, 'routine-shape')}>
            <span className="text-2xl break-words">{to}</span>
            <span className="font-normal">
              from {describeValues([hint.amount.min], hint.measureType)}
            </span>
          </button>
        )}
        <button type="button" onClick={leave} className={clsx(big, 'bg-fill')}>
          <span className="text-2xl break-words">{to ? hint.fromName : 'OK'}</span>
          {to && <span className="font-normal text-muted">stay on this</span>}
        </button>
      </div>
    </section>
  )
}
