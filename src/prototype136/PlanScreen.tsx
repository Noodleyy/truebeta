// PROTOTYPE for ticket 136, throwaway. The athlete's own Plan, in three ways.
import { clsx } from 'clsx'
import { Archive, CalendarSync, Check, ChevronRight, Feather, Play, CircleStop } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useExercises, type Exercise } from '../data/exercises.ts'
import type { Prescription, Routine } from '../data/routines.ts'
import { describeDose } from '../domain-ui/dose.ts'
import { RoutineBadge } from '../domain-ui/RoutineBadge.tsx'
import { paths } from '../domain-ui/routes.ts'
import { Screen, Subheading } from '../domain-ui/Screen.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { Stepper } from '../ui/Stepper.tsx'
import {
  ChooseWeekSheet,
  DeloadLine,
  FoldedText,
  SetsPerWeek,
  weekName,
  WeekPath,
  Wide,
} from './bits.tsx'
import { builtIns } from './plans.ts'
import {
  changePlan,
  chooseWeek,
  endCycle,
  setsOf,
  setState,
  startCycle,
  usePlans,
  usePrototype,
  type View,
} from './state.ts'

export function PlanScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { variant, plans } = usePrototype()
  const views = usePlans()
  const exercises = useExercises()
  if (!views || !exercises) return null
  const view = views.find((v) => v.plan.id === id)
  if (!view) return <Navigate to="/" replace />
  const { plan, running, deload } = view
  const Body = { A: Table, B: WeekByWeek, C: Links }[variant.adjust]!
  return (
    <Screen
      title={plan.name}
      back="/"
      action={
        <Button
          name="Archive plan"
          Icon={Archive}
          variant="quiet"
          wordOnDesktop
          onClick={() => {
            const before = plans.map(({ cycle, ...p }) =>
              p.id === id || !cycle ? p : { ...p, cycle },
            )
            changePlan(plan.id, ({ cycle }) => ({
              archived: true,
              ...(cycle && { cycle: { ...cycle, ended: 'stopped' as const } }),
            }))
            setState({ message: { text: `${plan.name} archived`, undo: before } })
            void navigate('/', { replace: true })
          }}
        />
      }
    >
      <Body view={view} exercises={exercises} />
      {!running && (
        <Wide
          name="Start cycle"
          Icon={Play}
          variant="primary"
          onClick={() => startCycle(plan.id)}
        />
      )}
      <FoldedText built={builtIns[plan.key]} summary="How this plan works" />
      {running &&
        (deload ? (
          <Wide
            name="Finish cycle"
            Icon={Check}
            onClick={() => {
              endCycle(plan.id, 'finished')
              void navigate('/')
            }}
          />
        ) : (
          <Wide
            name="Stop cycle"
            Icon={CircleStop}
            variant="quiet"
            onClick={() => endCycle(plan.id, 'stopped')}
          />
        ))}
    </Screen>
  )
}

type BodyProps = { view: View; exercises: Exercise[] }
const setSets = (view: View, id: string, sets: number[]) =>
  changePlan(view.plan.id, (p) => ({ sets: { ...p.sets, [id]: sets } }))

function RoutineHead({ routine, view }: { routine: Routine; view: View }) {
  return (
    <ListLink to={paths.routine(routine.id)} row>
      <RoutineBadge icon={routine.icon} colour={routine.colour} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-lg font-bold break-words">{routine.name}</span>
        {view.done.has(routine.id) && <span className="text-muted">Done this week</span>}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </ListLink>
  )
}

/** A: the weeks as a path, and every number of Sets in one table. A row opens its Sets per week. */
function Table({ view, exercises }: BodyProps) {
  const { plan, week, running, routines } = view
  const [choosing, setChoosing] = useState(false)
  const [open, setOpen] = useState<Prescription>()
  const nameOf = (p: Prescription) => exercises.find((e) => e.id === p.exerciseId)?.name ?? ''
  const cols = { gridTemplateColumns: `repeat(${plan.weeks}, minmax(0, 1fr))` }
  const now = running ? week : undefined
  return (
    <>
      <p className="text-lg font-bold">
        {running ? weekName(week, plan.weeks) : 'No cycle running'}
      </p>
      {running && <WeekPath week={now} weeks={plan.weeks} onChoose={() => setChoosing(true)} />}
      {running && view.deload && <DeloadLine />}
      <Subheading className="text-lg font-bold">Sets per week</Subheading>
      {routines.map((r) => (
        <Card key={r.id} data-routine-colour={r.colour} className="pb-2">
          <RoutineHead routine={r} view={view} />
          <div aria-hidden className="grid px-4 text-center text-sm text-muted" style={cols}>
            {Array.from({ length: plan.weeks }, (_, i) => (
              <span key={i} className="flex justify-center">
                {i === plan.weeks - 1 ? <Feather className="size-4" /> : i + 1}
              </span>
            ))}
          </div>
          <ul className="divide-y divide-edge">
            {r.prescriptions.map((p) => {
              const sets = setsOf(plan, p)
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    data-press-row
                    className="flex w-full cursor-pointer flex-col gap-1 px-4 py-2 text-left -outline-offset-2"
                    onClick={() => setOpen(p)}
                  >
                    <span className="font-bold break-words">{nameOf(p)}</span>
                    <span className="grid w-full text-center tabular-nums" style={cols}>
                      {sets.map((n, i) => (
                        <span
                          key={i}
                          className={clsx(
                            'mx-auto flex size-8 items-center justify-center rounded-full font-bold',
                            i + 1 === now ? 'bg-accent text-on-accent' : 'text-text',
                          )}
                        >
                          <span className="sr-only">Week {i + 1}: </span>
                          {n}
                        </span>
                      ))}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      ))}
      {choosing && <ChooseWeekSheet view={view} onClose={() => setChoosing(false)} />}
      {open && (
        <Sheet title={nameOf(open)} onClose={() => setOpen(undefined)}>
          <SetsPerWeek
            sets={setsOf(plan, open)}
            week={now}
            onChange={(sets) => setSets(view, open.id, sets)}
          />
        </Sheet>
      )}
    </>
  )
}

/** B: one week at a time, with its workouts as they are in that week. Sets change right there. */
function WeekByWeek({ view, exercises }: BodyProps) {
  const { plan, week, running, routines } = view
  const [shown, setShown] = useState(week)
  const last = shown === plan.weeks
  return (
    <>
      <WeekPath
        week={running ? week : undefined}
        weeks={plan.weeks}
        selected={shown}
        onChoose={setShown}
      />
      <div className="flex min-h-12 items-center justify-between gap-2">
        <Subheading className="text-lg font-bold">
          Week {shown}
          {last && ' · Deload'}
        </Subheading>
        {running && shown === week && <span className="text-muted">You are here</span>}
        {running && shown !== week && (
          <Wide
            name="Go to this week"
            Icon={CalendarSync}
            onClick={() => chooseWeek(plan.id, shown)}
          />
        )}
      </div>
      {running && shown !== week && (
        <p className="text-sm text-muted">
          The week you go to starts fresh. Everything you logged stays.
        </p>
      )}
      {last && <DeloadLine />}
      {routines.map((r) => (
        <Card key={r.id} data-routine-colour={r.colour} className="pb-2">
          <RoutineHead routine={r} view={shown === week ? view : { ...view, done: new Set() }} />
          <ul className="divide-y divide-edge">
            {r.prescriptions.map((p) => {
              const e = exercises.find((each) => each.id === p.exerciseId)
              const sets = setsOf(plan, p)
              const n = sets[shown - 1]!
              return (
                e && (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-x-2 px-4 py-1"
                  >
                    <span className="flex min-w-32 flex-1 flex-col">
                      <span className="font-bold break-words">{e.name}</span>
                      <span className="text-sm text-muted">
                        {describeDose({ ...p, sets: { min: n, max: n } }, e)}
                      </span>
                    </span>
                    <Stepper
                      label={`sets of ${e.name} in week ${shown}`}
                      value={n}
                      min={1}
                      onChange={(value) => setSets(view, p.id, sets.with(shown - 1, value))}
                    />
                  </li>
                )
              )
            })}
          </ul>
        </Card>
      ))}
    </>
  )
}

/** C: only where the Cycle is, and the Routines. Sets per week are in the sheet of each Exercise. */
function Links({ view }: BodyProps) {
  const { plan, week, running, routines } = view
  const [choosing, setChoosing] = useState(false)
  return (
    <>
      <Card className="flex items-center justify-between gap-2 p-2 pl-4">
        <span className="text-lg font-bold">
          {running ? weekName(week, plan.weeks) : 'No cycle running'}
        </span>
        {running && <Wide name="Change" Icon={CalendarSync} onClick={() => setChoosing(true)} />}
      </Card>
      {running && view.deload && <DeloadLine />}
      <ul className="flex flex-col gap-3">
        {routines.map((r) => (
          <Card as="li" key={r.id} data-routine-colour={r.colour}>
            <RoutineHead routine={r} view={view} />
          </Card>
        ))}
      </ul>
      <p className="text-muted">
        Open a routine to swap an exercise or change its sets in each week.
      </p>
      {choosing && <ChooseWeekSheet view={view} onClose={() => setChoosing(false)} />}
    </>
  )
}
