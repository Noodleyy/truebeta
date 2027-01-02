import { clsx } from 'clsx'
import { CirclePlay, Lock, Play, Plus, Settings, StepForward } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { startCycle, startFromRoutine, useAdvice, useHomePlans } from '../../data/cycles.ts'
import { routineIdsOfPlans } from '../../data/cycleRules.ts'
import { useExercises } from '../../data/exercises.ts'
import { useExportFile } from '../../data/exportFile.ts'
import { useMeasurements } from '../../data/measurements.ts'
import { usePlansToOffer } from '../../data/offeredPlans.ts'
import { pancakeRoutine, useRoutines, type Routine } from '../../data/routines.ts'
import { startEmptySession, useSessions, type Session } from '../../data/sessions.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button, IconButton } from '../../ui/Button.tsx'
import { HologramLink } from '../../ui/HologramLink.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { RoutineBadge } from '../../domain-ui/RoutineBadge.tsx'
import { Screen, Subheading } from '../../domain-ui/Screen.tsx'
import { useApplyUpdate } from '../../ui/useApplyUpdate.ts'
import { AdviceCard } from '../../domain-ui/AdviceCard.tsx'
import { ArchivedGroup } from '../../domain-ui/ArchivedGroup.tsx'
import { AfterBreakCard } from './AfterBreakCard.tsx'
import { HomeCard } from './HomeCard.tsx'
import { TrainingPlans } from './TrainingPlans.tsx'
import { AddedMessage } from './AddedMessage.tsx'
import { PancakeRow } from './PancakeRow.tsx'
import { ArchivedPlanRow } from './ArchivedPlanRow.tsx'
import { PlanGroup } from './PlanGroup.tsx'
import { planLinkId } from './planLinkId.ts'
import { PutAwayMessage } from '../../domain-ui/PutAwayMessage.tsx'
import { sessionDate } from '../../domain-ui/describeSession.ts'
import { useTodaysSession } from '../../domain-ui/useTodaysSession.ts'
import { useDesktop } from '../../ui/useDesktop.ts'
import { OpenBackup } from '../../domain-ui/OpenBackup.tsx'
import { useSave } from '../../ui/useSave.ts'
import { WeekRow } from './WeekRow.tsx'
import { Card } from '../../ui/Card.tsx'
import { rememberScreen } from '../../ui/screenHistory.ts'

export function HomeScreen({ installCard }: { installCard: ReactNode }) {
  const navigate = useNavigate()
  const routines = useRoutines()
  const sessions = useSessions()
  const plansToOffer = usePlansToOffer()
  const planned = useHomePlans()
  const exercises = useExercises()
  const advice = useAdvice()
  const measurements = useMeasurements()
  // All waited for, so that no Routine of a Plan is first listed among the others, and no Plan or
  // advice comes in above them later.
  const loaded = planned && exercises && advice
  const current =
    (loaded && routines?.filter((each) => !each.archived && !planned.inPlan.has(each.id))) || []
  const plans = loaded ? planned.plans : []
  const archivedPlans = planned?.archived ?? []
  // One that goes with an Archived Plan is not an item of its own.
  const inArchivedPlan = routineIdsOfPlans(archivedPlans.map(({ plan }) => plan))
  const archived =
    (planned && routines?.filter((each) => each.archived && !inArchivedPlan.has(each.id))) || []
  const { error, save } = useSave()
  const { lastExport, saveExport } = useExportFile()
  // With a Pancake routine of their own it does not stand with the training plans.
  const pancake = pancakeRoutine(routines ?? [])
  const withoutPancakeRoutine = !!routines && !!measurements && (!pancake || !!pancake.archived)
  // Not while loading: the hologram would flash by. An Archived Routine counts as one too.
  const noRoutines = routines?.length === 0
  // A backup brings Routines with it, and what became of it still has to be said.
  const [pickedBackup, setPickedBackup] = useState(false)
  useApplyUpdate()
  // There the sidebar has Settings and today's Session.
  const desktop = useDesktop()

  const open = (started: () => Promise<Session>) =>
    save(async () => {
      const stayed = rememberScreen()
      const session = await started()
      if (stayed()) await navigate(paths.session(session.id))
    })

  const start = (routine: Routine) => open(() => startFromRoutine(routine))

  // Unseen until what is above them is known, or they would move as they are tapped.
  const hiddenWhileLoading =
    !(routines && sessions && measurements && loaded && plansToOffer) && 'invisible'
  // At the end of a phone's screen, and beside the Routines from 1024 px.
  const actions = (
    <>
      <IconLink
        to={paths.newRoutine()}
        name="New routine"
        Icon={Plus}
        variant="secondary"
        wordOnDesktop
      />
      <Button
        name="Start empty session"
        Icon={CirclePlay}
        variant="primary"
        wordOnDesktop
        onClick={() => void open(startEmptySession)}
      />
    </>
  )

  return (
    <Screen
      title="Home"
      action={!desktop && <IconLink to={paths.settings()} name="Settings" Icon={Settings} />}
      above={
        <>
          <PutAwayMessage />
          <AddedMessage />
          {/* About the next workout, so at the top, and not the one card of HomeCard. */}
          {loaded &&
            advice.map((each) => (
              <AdviceCard
                key={each.cycleId}
                advice={each}
                // The focus moves on to the Plan, which says where it now is.
                onAnswered={(planId) => document.getElementById(planLinkId(planId))?.focus()}
              />
            ))}
          {plans.map((each) => (
            <AfterBreakCard key={each.plan.id} {...each} />
          ))}
          {!desktop && <WeekRow />}
          {!desktop && <Continue />}
          <HomeCard lastExport={lastExport} saveExport={saveExport} installCard={installCard} />
        </>
      }
      aside={
        desktop && (
          <div className={clsx('flex flex-col gap-4', hiddenWhileLoading)}>
            <Card className="p-3">
              <WeekRow />
            </Card>
            <div className="flex flex-col gap-2">{actions}</div>
          </div>
        )
      }
    >
      {error && <Alert>{error}</Alert>}
      {plans.map((each) => (
        <PlanGroup
          key={each.plan.id}
          {...each}
          exercises={exercises!}
          onStart={(routine) => void start(routine)}
          onStartCycle={() =>
            void save(async () => {
              await startCycle(each.plan.id)
            })
          }
        />
      ))}
      {plans.length > 0 && current.length > 0 && (
        <Subheading className="text-lg font-bold">Other routines</Subheading>
      )}
      {current.length > 0 && (
        <ul
          data-motion-list
          aria-label={plans.length > 0 ? 'Other routines' : 'Routines'}
          className="flex flex-col gap-3"
        >
          {current.map((routine) => (
            <RoutineRow
              key={routine.id}
              routine={routine}
              // The latest start first, so the first one found is the last time.
              last={sessions?.find((session) => session.routineId === routine.id)}
              onStart={() => void start(routine)}
            />
          ))}
        </ul>
      )}
      {noRoutines && <HologramLink to={paths.newRoutine()}>Your first routine</HologramLink>}
      {loaded && plansToOffer && (
        <TrainingPlans
          plans={plansToOffer}
          lastRow={withoutPancakeRoutine && <PancakeRow latest={measurements.at(-1)} />}
        />
      )}
      {(noRoutines || pickedBackup) && (
        <div className="flex flex-col items-center gap-2">
          <OpenBackup saveExport={saveExport} onPick={() => setPickedBackup(true)} />
        </div>
      )}
      {noRoutines && sessions?.length === 0 && measurements?.length === 0 && (
        <p className="flex items-center justify-center gap-2 text-muted">
          <Lock aria-hidden className="size-5 shrink-0" />
          Everything stays on this device.
        </p>
      )}
      <ArchivedGroup
        kind="routine"
        items={archived}
        planRows={archivedPlans.map((each) => (
          <ArchivedPlanRow key={each.plan.id} {...each} />
        ))}
      />
      {!desktop && (
        <div className={clsx('flex justify-center gap-4', hiddenWhileLoading)}>{actions}</div>
      )}
    </Screen>
  )
}

/** Opens the Routine, or starts it in one tap. */
function RoutineRow({
  routine,
  last,
  onStart,
}: {
  routine: Routine
  /** Its latest Session, if it has one. */
  last: Session | undefined
  onStart: () => void
}) {
  return (
    <Card as="li" data-routine-colour={routine.colour} className="flex items-center gap-2 pr-2">
      <ListLink to={paths.routine(routine.id)} row className="min-w-0 flex-1">
        <RoutineBadge icon={routine.icon} colour={routine.colour} />
        <span className="flex min-w-0 flex-col">
          <span className="font-bold break-words">{routine.name}</span>
          {last && (
            <>
              {/* Keeps the two apart in the link's name. */}{' '}
              <span className="text-muted">
                {sessionDate(last)}
                {/* After what is shown: the link's name has to start with that. */}
                <span className="sr-only">, last done</span>
              </span>
            </>
          )}
        </span>
      </ListLink>
      <IconButton name={`Start ${routine.name}`} Icon={Play} variant="routine" onClick={onStart} />
    </Card>
  )
}

/** Back to the Session that was started last, if that was today. */
function Continue() {
  const session = useTodaysSession()
  if (!session) return null
  return (
    <Card
      data-routine-colour={session.colour}
      className="flex items-center justify-between gap-2 p-2 pl-4"
    >
      <span className="flex min-w-0 flex-col">
        <span className="font-bold break-words">{session.name}</span>
        {session.plan && <span className="text-sm break-words">{session.plan}</span>}
      </span>
      <IconLink
        to={paths.session(session.id)}
        name="Continue"
        Icon={StepForward}
        variant="routine"
      />
    </Card>
  )
}
