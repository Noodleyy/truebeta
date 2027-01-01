import { clsx } from 'clsx'
import { Check, ChevronRight, Feather, Play } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router'
import type { HomePlan } from '../../data/cycleRules.ts'
import type { Exercise } from '../../data/exercises.ts'
import { setsOfWeek } from '../../data/plans.ts'
import type { Routine } from '../../data/routines.ts'
import { describeWeek } from '../../domain-ui/describeWeek.ts'
import { describeDose } from '../../domain-ui/dose.ts'
import { RoutineBadge } from '../../domain-ui/RoutineBadge.tsx'
import { paths } from '../../domain-ui/routes.ts'
import { Subheading } from '../../domain-ui/Screen.tsx'
import { Button, IconButton } from '../../ui/Button.tsx'
import { Card } from '../../ui/Card.tsx'

/** A Plan on Home: its week, the Routine that is up next large, and the others small below. */
export function PlanGroup({
  plan,
  routines,
  running,
  upNext,
  exercises,
  onStart,
  onStartCycle,
}: HomePlan & {
  exercises: Exercise[]
  onStart: (routine: Routine) => void
  onStartCycle: () => void
}) {
  const headingId = useId()
  const next = upNext?.routine
  const others = routines.filter((routine) => routine.id !== next?.id)
  // "Start cycle" goes once it did its work: the focus moves on to the button of what is up next.
  const startNext = useRef<HTMLButtonElement>(null)
  const startedCycle = useRef(false)
  useEffect(() => {
    if (!startedCycle.current || !startNext.current) return
    startedCycle.current = false
    startNext.current.focus()
  })
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      {/* A card about this Plan goes here, above its heading: after a break (#159), the advice (#162). */}
      <Subheading className="text-lg font-bold">
        <Link
          id={headingId}
          to={paths.plan(plan.id)}
          className="flex min-h-12 items-center gap-2 rounded-hold-wide"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="break-words">{plan.name}</span>{' '}
            {running && (
              <span className="text-base font-normal text-muted">
                {describeWeek(running.week, plan.weeks)}
              </span>
            )}
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
      </Subheading>
      {running?.deload && (
        <p className="flex items-center gap-2 text-muted">
          <Feather aria-hidden className="size-5 shrink-0" />
          Deload week: 1 set of everything, and go lighter too.
        </p>
      )}
      {!running && (
        <Button
          name="Start cycle"
          Icon={Play}
          shape="wide"
          className="px-4"
          onClick={() => {
            startedCycle.current = true
            onStartCycle()
          }}
        >
          Start cycle
        </Button>
      )}
      {running && next && (
        <Card
          data-routine-colour={next.colour}
          className="flex flex-col gap-3 border-2 border-routine-line p-4"
        >
          <Link to={paths.routine(next.id)} className="flex items-center gap-3 rounded-hold-wide">
            <RoutineBadge icon={next.icon} colour={next.colour} />
            <span className="flex min-w-0 flex-col">
              <span className="text-muted">
                {upNext.restFirst ? 'Up next, rest first' : 'Up next'}
              </span>{' '}
              <span className="text-2xl font-bold break-words">{next.name}</span>
            </span>
          </Link>
          <ul className="flex flex-col gap-1">
            {next.prescriptions.map((prescription) => {
              const exercise = exercises.find((each) => each.id === prescription.exerciseId)
              const sets = setsOfWeek(prescription, running.week, running.deload)
              return (
                exercise && (
                  <li key={prescription.id} className="flex flex-wrap justify-between gap-x-3">
                    <span className="min-w-0 font-bold break-words">{exercise.name}</span>
                    <span className="text-muted">
                      {describeDose({ ...prescription, sets }, exercise)}
                    </span>
                  </li>
                )
              )
            })}
          </ul>
          <Button
            ref={startNext}
            name={`Start ${next.name}`}
            Icon={Play}
            variant="routine"
            shape="wide"
            className="min-h-14"
            onClick={() => onStart(next)}
          >
            Start
          </Button>
        </Card>
      )}
      {others.length > 0 && (
        <ul
          data-motion-list
          aria-label={`Routines of ${plan.name}`}
          className={clsx(
            'grid grid-cols-2 gap-2',
            others.length !== 4 && 'min-[22.5rem]:grid-cols-3',
          )}
        >
          {others.map((routine) => {
            const done = running?.done.has(routine.id)
            return (
              <Card
                as="li"
                key={routine.id}
                data-routine-colour={routine.colour}
                className="flex min-w-0 flex-col items-center gap-2 p-2"
              >
                <Link
                  data-press-row
                  to={paths.routine(routine.id)}
                  className="flex w-full flex-1 flex-col items-center gap-1 rounded-[inherit] pt-1 text-center"
                >
                  <span className="relative">
                    <span className={clsx('block', done && 'opacity-50')}>
                      <RoutineBadge icon={routine.icon} colour={routine.colour} />
                    </span>
                    {done && (
                      <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-text text-surface">
                        <Check aria-hidden className="size-4" strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className="w-full text-sm font-bold break-words">{routine.name}</span>
                  {done && <span className="sr-only">, done this week</span>}
                </Link>
                <IconButton
                  name={`Start ${routine.name}`}
                  Icon={Play}
                  shape="wide"
                  variant={running ? 'secondary' : 'routine'}
                  className="w-full"
                  onClick={() => onStart(routine)}
                />
              </Card>
            )
          })}
        </ul>
      )}
    </section>
  )
}
