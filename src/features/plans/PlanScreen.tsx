import { CalendarSync, Check, CircleStop, Feather, Play, type LucideIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { builtInPlans } from '../../data/builtInPlans.ts'
import { finishCycle, goToWeek, startCycle, stopCycle, usePlan } from '../../data/cycles.ts'
import type { ShownPlan } from '../../data/cycles.ts'
import { useExercises, type Exercise } from '../../data/exercises.ts'
import { changeSetsOfWeek } from '../../data/routines.ts'
import { describeWeek } from '../../domain-ui/describeWeek.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Screen, Subheading } from '../../domain-ui/Screen.tsx'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import type { ButtonVariant } from '../../ui/buttonClass.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { useSave } from '../../ui/useSave.ts'
import { ArchivePlanButton } from './ArchivePlanButton.tsx'
import { EarlierCycles } from './EarlierCycles.tsx'
import { PlanText } from './PlanText.tsx'
import { WeekPath } from './WeekPath.tsx'
import { WeekRoutine } from './WeekRoutine.tsx'
import { rememberScreen } from '../../ui/screenHistory.ts'

/** The page of a Plan, week by week (paths.plan()). */
export function PlanScreen() {
  const { id = '' } = useParams()
  const shown = usePlan(id)
  const exercises = useExercises()
  // Archiving it from here leaves by itself, with something to say on Home.
  const [leaving, setLeaving] = useState(false)
  if (shown === null && !leaving) return <Navigate to={paths.home()} replace />
  if (!shown || !exercises) return null
  // Keyed, so that another Plan starts at its own week.
  return <PlanPage key={shown.plan.id} {...shown} exercises={exercises} onArchiving={setLeaving} />
}

/** A button with its word, over the full width. */
function WideButton({
  name,
  Icon,
  variant,
  onClick,
}: {
  name: string
  Icon: LucideIcon
  variant?: ButtonVariant
  onClick: () => void
}) {
  return (
    <Button
      name={name}
      Icon={Icon}
      shape="wide"
      className="px-4"
      onClick={onClick}
      {...(variant && { variant })}
    >
      {name}
    </Button>
  )
}

function PlanPage({
  plan,
  routines,
  running,
  earlier,
  exercises,
  onArchiving,
}: ShownPlan & { exercises: Exercise[]; onArchiving: (archiving: boolean) => void }) {
  const navigate = useNavigate()
  const { error, save, saveEach } = useSave()
  // Left out, it follows the week of the Cycle. Looking at a week changes nothing.
  const [chosen, setChosen] = useState<number>()
  const week = chosen ?? running?.week ?? 1
  const deload = week === plan.weeks
  const here = running?.week === week
  const builtIn = builtInPlans.find((each) => each.id === plan.builtIn)
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]))

  const shownWeek = useRef<HTMLButtonElement>(null)
  /**
   * The button that was pressed goes, so the focus moves to the week. That week is shown before the
   * write, so that the page does not jump when the Cycle changes.
   */
  const choose = (next: number, write: () => Promise<unknown>) => {
    setChosen(next)
    void save(async () => {
      await write()
    }).then((saved) => saved && shownWeek.current?.focus())
  }

  return (
    <Screen
      title={plan.name}
      back={paths.home()}
      action={<ArchivePlanButton planId={plan.id} save={save} onArchiving={onArchiving} />}
    >
      <WeekPath
        weeks={plan.weeks}
        current={running?.week}
        shown={week}
        shownRef={shownWeek}
        onShow={setChosen}
      />
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2">
        <Subheading className="text-lg font-bold">{describeWeek(week, plan.weeks)}</Subheading>
        {here && <span className="text-muted">You are here</span>}
        {running && !here && (
          <WideButton
            name="Go to this week"
            Icon={CalendarSync}
            onClick={() => choose(week, () => goToWeek(running.cycle.id, week))}
          />
        )}
      </div>
      {running && !here && (
        <p className="text-sm text-muted">
          The week you go to starts fresh. Everything you logged stays.
        </p>
      )}
      {deload && (
        <p className="flex items-center gap-2 text-muted">
          <Feather aria-hidden className="size-5 shrink-0" />
          Deload week: 1 set of everything, and go lighter too.
        </p>
      )}
      {error && <Alert>{error}</Alert>}
      {routines.map((routine) => (
        <WeekRoutine
          key={routine.id}
          routine={routine}
          exercises={byId}
          week={week}
          deload={deload}
          done={here && running.done.has(routine.id)}
          onStep={(prescription, by) =>
            void saveEach(() => changeSetsOfWeek(routine.id, prescription.id, week, plan.weeks, by))
          }
        />
      ))}
      {builtIn && (
        <Disclosure summary="How this plan works">
          <div className="border-t border-edge p-4">
            <PlanText builtIn={builtIn} />
          </div>
        </Disclosure>
      )}
      <EarlierCycles cycles={earlier} />
      {!running && (
        <WideButton
          name="Start cycle"
          Icon={Play}
          variant="primary"
          onClick={() => choose(1, () => startCycle(plan.id))}
        />
      )}
      {running &&
        (running.deload ? (
          <WideButton
            name="Finish cycle"
            Icon={Check}
            onClick={() =>
              void save(async () => {
                const stayed = rememberScreen()
                await finishCycle(running.cycle.id)
                if (stayed()) await navigate(paths.home(), { replace: true })
              })
            }
          />
        ) : (
          <WideButton
            name="Stop cycle"
            Icon={CircleStop}
            variant="quiet"
            onClick={() => choose(week, () => stopCycle(running.cycle.id))}
          />
        ))}
    </Screen>
  )
}
