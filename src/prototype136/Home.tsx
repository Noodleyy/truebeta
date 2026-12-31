/* eslint-disable */
// PROTOTYPE for ticket 136, throwaway. Plans on Home in three ways, the question after a break and the advice.
import { clsx } from 'clsx'
import { ArchiveRestore, Check, ChevronRight, Play, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useExercises } from '../data/exercises.ts'
import type { Routine } from '../data/routines.ts'
import { loggedSets, useSessions, type Session } from '../data/sessions.ts'
import { sessionDate } from '../domain-ui/describeSession.ts'
import { describeDose } from '../domain-ui/dose.ts'
import { RoutineBadge } from '../domain-ui/RoutineBadge.tsx'
import { paths } from '../domain-ui/routes.ts'
import { Subheading } from '../domain-ui/Screen.tsx'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { UndoMessage } from '../ui/UndoMessage.tsx'
import {
  ChooseWeekSheet,
  DeloadLine,
  PlanName,
  Tag,
  WeekBars,
  weekName,
  WeekPath,
  Wide,
} from './bits.tsx'
import { ExerciseHint } from '../prototype138/Elsewhere.tsx'
import { builtIns, otherKey } from './plans.ts'
import {
  changePlan,
  chooseWeek,
  endCycle,
  goOn,
  inARow,
  setsOf,
  setState,
  settleAdvice,
  startCycle,
  usePlans,
  usePrototype,
  type View,
} from './state.ts'

type Start = (routine: Routine) => void
const nextWords = (view: View) => (view.next?.rest ? 'Up next, rest first' : 'Up next')

export function PlanGroups({ onStart }: { onStart: Start }) {
  const views = usePlans()
  const { variant } = usePrototype()
  if (!views) return null
  const Group = { A: Rows, B: NextLarge, C: Path }[variant.home]!
  return (
    <>
      {views.map((view) => (
        <Group key={view.plan.id} view={view} onStart={onStart} />
      ))}
    </>
  )
}

function GroupHead({ view, bars = false }: { view: View; bars?: boolean }) {
  const { plan, week, running } = view
  return (
    <Link
      to={`/plan/${plan.id}`}
      className="flex min-h-12 flex-col justify-center gap-1.5 rounded-xl"
    >
      <span className="flex w-full items-center gap-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <Subheading className="text-lg font-bold break-words">{plan.name}</Subheading>
          {running && <span className="text-muted">{weekName(week, plan.weeks)}</span>}
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </span>
      {bars && running && <WeekBars week={week} weeks={plan.weeks} />}
    </Link>
  )
}
function StartCycle({ view }: { view: View }) {
  if (view.running || view.finished) return null
  return <Wide name="Start cycle" Icon={Play} onClick={() => startCycle(view.plan.id)} />
}

/** The badge, with a check mark once the Routine was done this week. */
function DoneBadge({ routine, done }: { routine: Routine; done: boolean }) {
  return (
    <span className="relative shrink-0">
      <span className={clsx('block', done && 'opacity-50')}>
        <RoutineBadge icon={routine.icon} colour={routine.colour} />
      </span>
      {done && (
        <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-text text-surface">
          <Check aria-hidden className="size-4" strokeWidth={3} />
        </span>
      )}
    </span>
  )
}
const useLast = () => {
  const sessions = useSessions()
  return (routine: Routine): Session | undefined =>
    sessions?.find((s) => s.routineId === routine.id)
}

function RoutineLine({ view, routine, onStart }: { view: View; routine: Routine; onStart: Start }) {
  const last = useLast()(routine)
  const done = view.done.has(routine.id)
  const next = view.next?.routine.id === routine.id
  return (
    <>
      <ListLink to={paths.routine(routine.id)} row className="min-w-0 flex-1">
        <DoneBadge routine={routine} done={done} />
        <span className="flex min-w-0 flex-col items-start">
          <span className="font-bold break-words">{routine.name}</span>{' '}
          {next ? (
            <Tag strong>{nextWords(view)}</Tag>
          ) : done ? (
            <span className="text-muted">Done this week</span>
          ) : (
            last && <span className="text-muted">{sessionDate(last)}</span>
          )}
        </span>
      </ListLink>
      <IconButton
        name={`Start ${routine.name}`}
        Icon={Play}
        variant={next || !view.running ? 'routine' : 'secondary'}
        onClick={() => onStart(routine)}
      />
    </>
  )
}

/** A: the same cards as today, under a heading with the week. */
function Rows({ view, onStart }: { view: View; onStart: Start }) {
  return (
    <section className="flex flex-col gap-3">
      <GroupHead view={view} bars />
      {view.running && view.deload && <DeloadLine />}
      <StartCycle view={view} />
      <ul className="flex flex-col gap-3">
        {view.routines.map((r) => (
          <Card
            as="li"
            key={r.id}
            data-routine-colour={r.colour}
            className="flex items-center gap-2 pr-2"
          >
            <RoutineLine view={view} routine={r} onStart={onStart} />
          </Card>
        ))}
      </ul>
    </section>
  )
}

/** B: the next workout large, with what is in it. The others small below. */
function NextLarge({ view, onStart }: { view: View; onStart: Start }) {
  const exercises = useExercises() ?? []
  const next = view.next?.routine
  const others = view.routines.filter((r) => r.id !== next?.id)
  return (
    <section className="flex flex-col gap-3">
      <GroupHead view={view} />
      <StartCycle view={view} />
      {next && (
        <Card
          data-routine-colour={next.colour}
          className="flex flex-col gap-3 border-2 border-routine-line p-4"
        >
          <Link to={paths.routine(next.id)} className="flex items-center gap-3 rounded-xl">
            <RoutineBadge icon={next.icon} colour={next.colour} />
            <span className="flex min-w-0 flex-col">
              <span className="text-muted">{nextWords(view)}</span>
              <span className="text-2xl font-bold break-words">{next.name}</span>
            </span>
          </Link>
          <ul className="flex flex-col gap-1">
            {next.prescriptions.map((p) => {
              const e = exercises.find((each) => each.id === p.exerciseId)
              const n = setsOf(view.plan, p)[view.week - 1]!
              return (
                e && (
                  <li key={p.id} className="flex flex-wrap justify-between gap-x-3">
                    <span className="font-bold">{e.name}</span>
                    <span className="text-muted">
                      {describeDose({ ...p, sets: { min: n, max: n } }, e)}
                    </span>
                    {!view.deload && <ExerciseHint prescription={p} />}
                  </li>
                )
              )
            })}
          </ul>
          {view.deload && <DeloadLine />}
          <Button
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
      <ul className={clsx('grid gap-2', others.length === 4 ? 'grid-cols-2' : 'grid-cols-3')}>
        {others.map((r) => (
          <Card
            as="li"
            key={r.id}
            data-routine-colour={r.colour}
            className="flex flex-col items-center gap-2 p-2"
          >
            <Link
              to={paths.routine(r.id)}
              className="flex w-full flex-1 flex-col items-center gap-1 rounded-xl pt-1 text-center"
            >
              <DoneBadge routine={r} done={view.done.has(r.id)} />
              <span className="text-sm font-bold">{r.name}</span>
              {view.done.has(r.id) && <span className="sr-only">, done this week</span>}
            </Link>
            <IconButton
              name={`Start ${r.name}`}
              Icon={Play}
              shape="wide"
              variant={view.running ? 'secondary' : 'routine'}
              className="w-full"
              onClick={() => onStart(r)}
            />
          </Card>
        ))}
      </ul>
    </section>
  )
}

/** C: one card for the whole Plan, with its weeks as holds. A hold goes to that week. */
function Path({ view, onStart }: { view: View; onStart: Start }) {
  const [choosing, setChoosing] = useState(false)
  const { plan, running, week, done, routines } = view
  return (
    <Card as="section" className="flex flex-col">
      <div className="flex flex-col gap-2 p-4 pb-3">
        <GroupHead view={view} />
        {running && <WeekPath week={week} weeks={plan.weeks} onChoose={() => setChoosing(true)} />}
        {running && view.deload && <DeloadLine />}
        {running && (
          <p className="text-muted">
            {done.size} of {routines.length} workouts done
          </p>
        )}
        <StartCycle view={view} />
      </div>
      <ul className="divide-y divide-edge border-t border-edge">
        {routines.map((r) => (
          <li key={r.id} data-routine-colour={r.colour} className="flex items-center gap-2 pr-2">
            <RoutineLine view={view} routine={r} onStart={onStart} />
          </li>
        ))}
      </ul>
      {choosing && <ChooseWeekSheet view={view} onClose={() => setChoosing(false)} />}
    </Card>
  )
}

/* The question and the advice */

export function PlanNotices() {
  const views = usePlans()
  const { message } = usePrototype()
  return (
    <>
      {message && (
        <UndoMessage
          message={message?.text}
          onUndo={async () => {
            if (message?.undo) setState({ plans: message.undo, message: undefined })
          }}
        />
      )}
      {views?.map((view) =>
        view.finished ? (
          <Advice key={view.plan.id} view={view} />
        ) : view.away ? (
          <Away key={view.plan.id} view={view} />
        ) : null,
      )}
    </>
  )
}

function Away({ view }: { view: View }) {
  const { plan, week, deload, away } = view
  return (
    <Card as="section" className="flex flex-col gap-3 p-4">
      <Subheading className="text-lg font-bold">Welcome back</Subheading>
      <p>
        It has been {away} days since your last workout of {plan.name}. How do you want to go on?
      </p>
      <div className="flex flex-col gap-2">
        <Wide name={`Go on with week ${week}`} Icon={Play} onClick={() => goOn(plan.id)} />
        {deload ? (
          <Wide name="Finish cycle" Icon={Check} onClick={() => endCycle(plan.id, 'finished')} />
        ) : (
          week > 2 && (
            <Wide
              name={`Go back to week ${week - 1}`}
              Icon={ChevronRight}
              onClick={() => chooseWeek(plan.id, week - 1)}
            />
          )
        )}
        <Wide
          name="Start again from week 1"
          Icon={ChevronRight}
          onClick={() => chooseWeek(plan.id, 1)}
        />
      </div>
    </Card>
  )
}

/** Such as "Front lever hold: Tuck 8 s → Advanced tuck 5 s", from the first and last week before the deload. */
function useChanges(view: View) {
  const { tags } = usePrototype()
  const sessions = useSessions() ?? []
  const exercises = useExercises() ?? []
  const mine = sessions.filter(
    (s) => tags[s.id]?.cycle === view.plan.cycle?.id && !tags[s.id]?.deload,
  )
  const seen = new Set<string>()
  return view.routines
    .flatMap((r) => (view.plan.kinds[r.id] === 'skill' ? r.prescriptions : []))
    .flatMap((p) => {
      const e = exercises.find((each) => each.id === p.exerciseId)
      if (!e || seen.has(e.id)) return []
      seen.add(e.id)
      const done = mine
        .flatMap((s) =>
          s.exercises.filter((x) => x.exerciseId === e.id && loggedSets(x).length > 0),
        )
        .map((x) => {
          const best = Math.max(...loggedSets(x).map((s) => s.value))
          const step = e.ladder?.find((s) => s.id === x.step)?.name
          return [step, `${best}${e.measureType === 'seconds' ? ' s' : ' reps'}`]
            .filter(Boolean)
            .join(' ')
        })
      const [now, then] = [done[0], done.at(-1)]
      return now && then ? [{ name: e.name, then, now }] : []
    })
}

function Advice({ view, onSummary = false }: { view: View; onSummary?: boolean }) {
  const navigate = useNavigate()
  const { finished, plans } = usePrototype()
  const changes = useChanges(view)
  const { key, name, id, weeks } = view.plan
  const row = inARow(key, finished)
  const other = otherKey(key)
  const otherName = builtIns[other].name
  const otherPlan = plans.find((p) => p.key === other && !p.archived)
  const again = () => {
    startCycle(id)
    if (onSummary) void navigate('/')
  }
  const change = () => {
    if (!otherPlan) return void navigate(`/plans/${other}`, { state: { from: id } })
    startCycle(otherPlan.id)
    if (onSummary) void navigate('/')
  }
  const changeWords = `${otherPlan ? 'Start' : 'Add'} ${otherName}`
  const ask = key === 'skill' && row >= 2
  const advised = key === 'hypertrophy' && row >= 2 ? 'other' : 'again'
  const text =
    key === 'hypertrophy'
      ? row >= 2
        ? `That makes ${row} in a row. Now use your new strength: go on with ${otherName}, ${builtIns[other].weeks} weeks.`
        : `${weeks} weeks done. Do it once more to build more muscle, before you go back to skill.`
      : `${weeks} weeks done. Skill takes time, so do it once more.`
  return (
    <Card as="section" className="flex flex-col gap-3 border-2 border-accent p-4">
      <Subheading className="text-lg font-bold">{name} is finished</Subheading>
      {ask ? (
        <>
          <p>Your best sets in the first and the last week:</p>
          <ul className="flex flex-col gap-1">
            {changes.map((c) => (
              <li key={c.name}>
                <span className="font-bold">{c.name}:</span> {c.then} → {c.now}
              </li>
            ))}
          </ul>
          <p className="font-bold">Are you getting better?</p>
          <Wide name="Yes, another skill cycle" Icon={Check} variant="primary" onClick={again} />
          <Wide name="No, back to hypertrophy" Icon={X} variant="primary" onClick={change} />
        </>
      ) : (
        <>
          <p>{text}</p>
          <Wide
            name={advised === 'again' ? 'Start another cycle' : changeWords}
            Icon={Play}
            variant="primary"
            onClick={advised === 'again' ? again : change}
          />
          <Wide
            name={
              advised === 'again' ? `${changeWords} instead` : 'Another hypertrophy cycle instead'
            }
            Icon={ChevronRight}
            onClick={advised === 'again' ? change : again}
          />
        </>
      )}
      <Wide name="Not now" Icon={X} variant="quiet" onClick={settleAdvice} />
    </Card>
  )
}

/** On the summary right after finishing. */
export function AfterSession({
  place,
  session,
  onStart,
}: {
  place: 'top' | 'bottom'
  session: Session
  onStart: Start
}) {
  const views = usePlans()
  const view = views?.find((v) => v.routines.some((r) => r.id === session.routineId))
  if (!view) return null
  if (place === 'top') return view.finished ? <Advice view={view} onSummary /> : null
  if (view.finished) return null
  const next = view.next
  const goOnNow =
    next &&
    !next.rest &&
    view.plan.kinds[session.routineId!] === 'skill' &&
    view.plan.kinds[next.routine.id] === 'hypertrophy'
  if (!goOnNow) return null
  return (
    <Wide
      name={`Go on with ${next.routine.name}`}
      Icon={Play}
      onClick={() => onStart(next.routine)}
    />
  )
}

/** Rows of the Archived group. A Plan is one item, and can be deleted from here only. */
export function ArchivedPlans() {
  const { plans } = usePrototype()
  return plans
    .filter((p) => p.archived)
    .map((p) => (
      <li key={p.id} className="flex items-center gap-2 pr-2">
        <span className="flex min-w-0 flex-1 flex-col px-4 py-2">
          <span className="break-words">{p.name}</span>
          <span className="text-sm text-muted">Plan with {p.routineIds.length} routines</span>
        </span>
        <IconButton
          name={`Delete ${p.name}`}
          Icon={Trash2}
          variant="quiet"
          onClick={() =>
            setState({
              plans: plans.filter((each) => each.id !== p.id),
              message: { text: `${p.name} deleted`, undo: plans },
            })
          }
        />
        <IconButton
          name={`Bring back ${p.name}`}
          Icon={ArchiveRestore}
          variant="quiet"
          onClick={() => {
            changePlan(p.id, () => ({ archived: false }))
            setState({ message: undefined })
          }}
        />
      </li>
    ))
}
export { PlanName }
