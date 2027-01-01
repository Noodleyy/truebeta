import { TrendingDown, TrendingUp } from 'lucide-react'
import type { Exercise } from '../../data/exercises.ts'
import { nextHints } from '../../data/progressHint.ts'
import { useProgressHintsSwitch } from '../../data/progressHintsSwitch.ts'
import type { Routine } from '../../data/routines.ts'
import type { Session } from '../../data/sessions.ts'
import { useTimeOfVisit } from '../../data/useTimeOfVisit.ts'
import { Subheading } from '../../domain-ui/Screen.tsx'
import { Card } from '../../ui/Card.tsx'
import { describeNext } from './describeHint.ts'

/** What the Progress hints say of the next time, on the summary. Nothing without one. */
export function NextTime({
  session,
  sessions,
  exercises,
  routine,
}: {
  session: Session
  sessions: Session[]
  exercises: Exercise[]
  routine: Routine | undefined
}) {
  const [enabled] = useProgressHintsSwitch()
  const now = useTimeOfVisit()
  const hints = nextHints({ session, sessions, exercises, routine, now, enabled })
  if (hints.length === 0) return null
  return (
    <>
      <Subheading className="text-muted">Next time</Subheading>
      <Card as="ul" aria-label="Next time" className="divide-y divide-edge">
        {hints.map(({ id, exercise, on, hint }) => {
          const Arrow = hint.direction === 'up' ? TrendingUp : TrendingDown
          return (
            <li key={id} className="flex items-center gap-3 px-4 py-2">
              <Arrow aria-hidden className="size-5 shrink-0" />
              <span className="flex min-w-0 flex-col">
                <span className="font-bold break-words">{exercise.name}</span>
                <span className="break-words text-muted">{describeNext(hint, on, exercise)}</span>
              </span>
            </li>
          )
        })}
      </Card>
      <p className="text-sm text-muted">You choose it when you do this again.</p>
    </>
  )
}
