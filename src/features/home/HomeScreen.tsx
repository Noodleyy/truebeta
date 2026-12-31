import { clsx } from 'clsx'
import { CirclePlay, Lock, Play, Plus, Settings, StepForward } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useExportFile } from '../../data/exportFile.ts'
import { useRoutines, type Routine } from '../../data/routines.ts'
import { startEmptySession, useSessions, type Session } from '../../data/sessions.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button, IconButton } from '../../ui/Button.tsx'
import { HologramLink } from '../../ui/HologramLink.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { RoutineBadge } from '../../domain-ui/RoutineBadge.tsx'
import { Screen } from '../../domain-ui/Screen.tsx'
import { useApplyUpdate } from '../../ui/useApplyUpdate.ts'
import { ArchivedGroup } from '../../domain-ui/ArchivedGroup.tsx'
import { HomeCard } from './HomeCard.tsx'
import { AddedMessage } from './AddedMessage.tsx'
import { PutAwayMessage } from '../../domain-ui/PutAwayMessage.tsx'
import { sessionDate } from '../../domain-ui/describeSession.ts'
import { useTodaysSession } from '../../domain-ui/useTodaysSession.ts'
import { useDesktop } from '../../ui/useDesktop.ts'
import { OpenBackup } from '../../domain-ui/OpenBackup.tsx'
import { useSave } from '../../ui/useSave.ts'
import { ArchivedPlans, PlanGroups, PlanName, PlanNotices } from '../../prototype136/Home.tsx'
import { PlansButton, PlansForNewcomer, PlansOnHome } from '../../prototype136/Find.tsx'
import { startPlanned, usePrototype } from '../../prototype136/state.ts'
import { Subheading } from '../../domain-ui/Screen.tsx'
import { WeekRow } from './WeekRow.tsx'
import { Card } from '../../ui/Card.tsx'
import { RoutineHint } from '../../prototype138/Elsewhere.tsx'

export function HomeScreen({ installCard }: { installCard: ReactNode }) {
  const navigate = useNavigate()
  const routines = useRoutines()
  const sessions = useSessions()
  const { plans, variant } = usePrototype()
  const planned = new Set(plans.flatMap((plan) => plan.routineIds))
  const inPlan = plans.some((plan) => !plan.archived)
  const current = routines?.filter((routine) => !routine.archived && !planned.has(routine.id)) ?? []
  const archived = routines?.filter((routine) => routine.archived) ?? []
  const { error, save } = useSave()
  const { lastExport, saveExport } = useExportFile()
  // Not while loading: the hologram would flash by. An Archived Routine counts as one too.
  const noRoutines = routines?.length === 0
  // A backup brings Routines with it, and what became of it still has to be said.
  const [pickedBackup, setPickedBackup] = useState(false)
  useApplyUpdate()
  // There the sidebar has Settings and today's Session.
  const desktop = useDesktop()

  const open = (started: () => Promise<Session>) =>
    save(async () => {
      const session = await started()
      await navigate(paths.session(session.id))
    })

  const start = (routine: Routine) => open(() => startPlanned(routine))

  // Unseen until what is above them is known, or they would move as they are tapped.
  const hiddenWhileLoading = !(routines && sessions) && 'invisible'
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
      <PlansButton />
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
          <PlanNotices />
          {!desktop && <WeekRow />}
          {!desktop && <Continue />}
          {/* PROTOTYPE: the test data would always ask for a backup. */}
          {import.meta.env.MODE === 'test' && (
            <HomeCard lastExport={lastExport} saveExport={saveExport} installCard={installCard} />
          )}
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
      <PlanGroups onStart={(routine) => void start(routine)} />
      {inPlan && current.length > 0 && (
        <Subheading className="pt-2 text-lg font-bold">Other routines</Subheading>
      )}
      {current.length > 0 && (
        <ul data-motion-list aria-label="Routines" className="flex flex-col gap-3">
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
      {noRoutines && (
        <HologramLink to={paths.newRoutine()}>
          {variant.find === 'B' ? 'Your first routine or training plan' : 'Your first routine'}
        </HologramLink>
      )}
      {noRoutines && <PlansForNewcomer />}
      <PlansOnHome />
      {(noRoutines || pickedBackup) && (
        <div className="flex flex-col items-center gap-2">
          <OpenBackup saveExport={saveExport} onPick={() => setPickedBackup(true)} />
        </div>
      )}
      {noRoutines && sessions?.length === 0 && (
        <p className="flex items-center justify-center gap-2 text-muted">
          <Lock aria-hidden className="size-5 shrink-0" />
          Everything stays on this device.
        </p>
      )}
      <ArchivedGroup
        kind="routine"
        items={archived}
        extra={plans.some((plan) => plan.archived) && <ArchivedPlans />}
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
          <RoutineHint routine={routine} />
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
        <PlanName routineId={session.routineId} />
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
