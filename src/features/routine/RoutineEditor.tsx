import { Archive, Check, Plus, Share2, Trash2 } from 'lucide-react'
import { clsx } from 'clsx'
import { useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { putAway, useUsedIds } from '../../data/archive.ts'
import type { Exercise } from '../../data/exercises.ts'
import {
  createRoutine,
  updateRoutine,
  type Prescription,
  type Routine,
} from '../../data/routines.ts'
import { move } from '../../data/move.ts'
import { defaultRoutineIcon, type RoutineColour, type RoutineIcon } from '../../data/routineLook.ts'
import { plannedStepIds } from '../../data/ladder.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { ListRow } from '../../ui/ListRow.tsx'
import { ReorderList } from '../../ui/ReorderList.tsx'
import { RoutineBadgeButton } from '../../domain-ui/RoutineBadge.tsx'
import { Screen } from '../../domain-ui/Screen.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { AddExerciseSheet } from '../../domain-ui/AddExerciseSheet.tsx'
import { putAwayState } from '../../domain-ui/usePutAway.ts'
import { useSave } from '../../ui/useSave.ts'
import { InPanel } from '../../ui/Sheet.tsx'
import { useDesktop } from '../../ui/useDesktop.ts'
import { cardClass } from '../../ui/cardClass.ts'
import { isUnchanged } from './isUnchanged.ts'
import { LookSheet } from './LookSheet.tsx'
import { PasteShared } from './PasteShared.tsx'
import { describeDose } from '../../domain-ui/dose.ts'
import { measureTypes } from '../../domain-ui/measureTypes.ts'
import { PrescriptionSheet } from './PrescriptionSheet.tsx'
import { PlanName, WeekSets } from '../../prototype136/bits.tsx'
import { PlansInNewRoutine } from '../../prototype136/Find.tsx'
import { changePlan, setsOf, usePlanOf, usePlans } from '../../prototype136/state.ts'
import { ShareCard } from './ShareCard.tsx'
import { Unfold } from './Unfold.tsx'

/** What is being edited beside the draft: its look, the choice of an Exercise, or a Prescription. */
type Editing = 'look' | 'add' | { id: string; swap?: boolean }

/** A draft of a Routine: nothing of it is stored until it is saved. */
export function RoutineEditor({
  routine,
  initialColour,
  exercises,
  onLeaving,
}: {
  routine?: Routine
  /** Its own, or the one the app picked for a new Routine. */
  initialColour: RoutineColour
  exercises: Exercise[]
  /** Called before the Routine is archived or deleted. */
  onLeaving?: () => void
}) {
  const navigate = useNavigate()
  const [name, setName] = useState(routine?.name ?? '')
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(routine?.prescriptions ?? [])
  const [icon, setIcon] = useState<RoutineIcon>(routine?.icon ?? defaultRoutineIcon)
  const [colour, setColour] = useState(initialColour)
  const [chosen, setChosen] = useState<Editing>()
  const [nameMissing, setNameMissing] = useState(false)
  const { error, save } = useSave()
  const used = useUsedIds()
  const desktop = useDesktop()
  const panel = useRef<HTMLDivElement>(null)
  const lookButton = useRef<HTMLButtonElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  // Something typed in the panel that cannot be stored.
  const [invalid, setInvalid] = useState(false)
  const plan = usePlanOf(routine?.id)
  const view = usePlans()?.find((each) => each.plan.id === plan?.id)
  const week = view?.running ? view.week : undefined
  const [weekDraft, setWeekDraft] = useState<Record<string, number[]>>({})
  const [sharing, setSharing] = useState(false)
  const shareButton = useRef<HTMLButtonElement>(null)

  const rows = prescriptions.flatMap((prescription) => {
    const exercise = exercises.find((each) => each.id === prescription.exerciseId)
    if (!exercise) return []
    const n = plan && (weekDraft[prescription.id] ?? setsOf(plan, prescription))[(week ?? 1) - 1]!
    const dose = describeDose(
      n ? { ...prescription, sets: { min: n, max: n } } : prescription,
      exercise,
    )
    return [{ id: prescription.id, name: exercise.name, dose }]
  })
  // From 1024 px the panel always shows something: unless chosen, the first Exercise.
  const byDefault: Editing | undefined = rows[0] ? { id: rows[0].id } : 'add'
  const editing = chosen ?? (desktop ? byDefault : undefined)
  const swapping = typeof editing === 'object' && editing.swap === true
  const openId = typeof editing === 'object' ? editing.id : undefined
  const openPrescription = prescriptions.find((each) => each.id === openId)
  const openExercise = exercises.find((each) => each.id === openPrescription?.exerciseId)

  const keepOpen = () => {
    if (desktop) setChosen(editing)
  }

  const focusPanel = () => {
    if (desktop) panel.current?.focus()
  }

  /** Shows what cannot be stored, instead of leaving it and dropping it. */
  const refuseToLeave = () => {
    if (!desktop || !invalid) return false
    focusPanel()
    panel.current?.querySelector('[role=alert]')?.scrollIntoView?.({ block: 'nearest' })
    return true
  }

  const choose = (next: Editing) => {
    const same = typeof next === 'object' ? next.id === openId : next === editing
    if (!same && refuseToLeave()) return
    setChosen(next)
    focusPanel()
  }

  /** From the panel back to what chose its content. */
  const leavePanel = () => {
    if (openId !== undefined) {
      const main = panel.current?.closest('main')
      main?.querySelector<HTMLElement>(`[data-row="${openId}"]`)?.focus()
      return
    }
    const opener = editing === 'look' ? lookButton : addButton
    opener.current?.focus()
    setChosen(undefined)
  }

  const closeEditing = desktop ? leavePanel : () => setChosen(undefined)

  const change = (changed: Prescription) =>
    setPrescriptions((current) => current.map((each) => (each.id === changed.id ? changed : each)))

  const add = (exercise: Exercise) => {
    const amount = measureTypes[exercise.measureType].defaultAmount
    const id = crypto.randomUUID()
    setPrescriptions((current) => [
      ...current,
      {
        id,
        exerciseId: exercise.id,
        sets: { min: 3, max: 3 },
        amount: { min: amount, max: amount },
      },
    ])
    setChosen(desktop ? { id } : undefined)
    focusPanel()
  }

  /** The same place, Sets and rest. Reps or hold time only with the same Measure type. */
  const swap = (exercise: Exercise) => {
    setPrescriptions((current) =>
      current.map((each) => {
        if (each.id !== openId) return each
        const old = exercises.find((one) => one.id === each.exerciseId)
        const amount = measureTypes[exercise.measureType].defaultAmount
        const kept = { ...each }
        delete kept.step
        delete kept.addedWeight
        return {
          ...kept,
          exerciseId: exercise.id,
          amount:
            old?.measureType === exercise.measureType ? each.amount : { min: amount, max: amount },
        }
      }),
    )
    setChosen({ id: openId! })
  }

  /** What saving would store. */
  const fields = { name: name.trim(), icon, colour, prescriptions }

  /** Stores the draft and does what comes after, unless something cannot be stored. */
  const saveDraft = async (then: () => void | Promise<void>) => {
    if (refuseToLeave()) return
    if (!name.trim()) return setNameMissing(true)
    await save(async () => {
      if (plan) changePlan(plan.id, (p) => ({ sets: { ...p.sets, ...weekDraft } }))
      await (routine ? updateRoutine(routine.id, fields) : createRoutine(fields))
      await then()
    })
  }

  const putRoutineAway = ({ id, name }: Routine) =>
    save(async () => {
      onLeaving?.()
      const state = putAwayState(await putAway('routine', id, name))
      await navigate(paths.home(), { replace: true, state })
    })

  // Not before it is known which of the two it is.
  const inUse = routine !== undefined && used?.routine.has(routine.id)
  const putAwayName = inUse ? 'Archive routine' : 'Delete routine'
  const putAwayButton = routine && !routine.archived && used && (
    <Button
      name={putAwayName}
      Icon={inUse ? Archive : Trash2}
      variant="quiet"
      wordOnDesktop
      onClick={() => void putRoutineAway(routine)}
    />
  )

  const closeSharing = () => {
    setSharing(false)
    shareButton.current?.focus()
  }

  /** Escape on the Share button or in its card. */
  const closeSharingOnEscape = (event: KeyboardEvent) => {
    // Already used, such as to take a tooltip away.
    if (sharing && event.key === 'Escape' && !event.defaultPrevented) closeSharing()
  }

  // What the card of sharing asks to save first.
  const unsaved =
    routine !== undefined && ((desktop && invalid) || !isUnchanged(fields, routine, exercises))

  // Of a saved Routine only: the link holds what is stored.
  const share = routine && (
    <Button
      ref={shareButton}
      name="Share routine"
      Icon={Share2}
      variant="quiet"
      wordOnDesktop
      aria-expanded={sharing}
      className={clsx(sharing && 'bg-fill')}
      onClick={() => (sharing ? closeSharing() : setSharing(true))}
      onKeyDown={closeSharingOnEscape}
    />
  )

  const aside = (
    <div
      ref={panel}
      // A region only where it is one: below 1024 px these are sheets, and there is no box.
      role={desktop ? 'region' : undefined}
      aria-label={desktop ? 'Editing' : undefined}
      tabIndex={desktop ? -1 : undefined}
      // A card from 1024 px: without a box below it, its looks do not show.
      className={cardClass(
        'card',
        'contents lg:in-data-frame:flex lg:in-data-frame:min-w-0 lg:in-data-frame:flex-col lg:in-data-frame:gap-4 lg:in-data-frame:self-start lg:in-data-frame:p-2.5',
      )}
      // Once used, what was shown by default counts as chosen, and stays open below 1024 px.
      onFocus={(event) => {
        if (event.target !== event.currentTarget) keepOpen()
      }}
      // Safari does not focus a button that is clicked or tapped.
      onPointerDown={keepOpen}
      onKeyDown={(event) => {
        if (desktop && event.key === 'Escape' && !event.defaultPrevented) leavePanel()
      }}
    >
      <InPanel value={desktop}>
        {editing === 'look' && (
          <LookSheet
            icon={icon}
            colour={colour}
            onIcon={setIcon}
            onColour={setColour}
            onClose={closeEditing}
          />
        )}
        {editing === 'add' && (
          <AddExerciseSheet
            exercises={exercises}
            draftIds={new Set(prescriptions.map((each) => each.exerciseId))}
            onPick={add}
            // In a Routine without Exercises there is nothing to go back to.
            onClose={desktop && rows.length === 0 ? undefined : closeEditing}
          />
        )}
        {openPrescription && openExercise && swapping && (
          <AddExerciseSheet
            title={`Swap ${openExercise.name}`}
            exercises={exercises.filter((each) => each.id !== openExercise.id)}
            onPick={swap}
            onClose={() => setChosen({ id: openPrescription.id })}
          />
        )}
        {openPrescription && openExercise && !swapping && (
          <PrescriptionSheet
            // It starts from the Prescription it is given.
            key={`${openPrescription.id}-${openExercise.id}`}
            onSwap={() => setChosen({ id: openPrescription.id, swap: true })}
            prescription={openPrescription}
            fallbackFocus={addButton}
            exercise={openExercise}
            draftStepIds={new Set(plannedStepIds(prescriptions, openExercise.id))}
            onDone={(changed) => {
              change(changed)
              setChosen(undefined)
            }}
            onChange={change}
            onInvalid={setInvalid}
            onRemove={() => {
              setPrescriptions((current) =>
                current.filter((each) => each.id !== openPrescription.id),
              )
              setChosen(undefined)
              if (desktop) addButton.current?.focus()
            }}
            onClose={() => setChosen(undefined)}
          />
        )}
      </InPanel>
    </div>
  )

  return (
    <WeekSets
      value={
        plan && {
          plan,
          week,
          setsOf: (p) => weekDraft[p.id] ?? setsOf(plan, p),
          change: (id, sets) => setWeekDraft((draft) => ({ ...draft, [id]: sets })),
        }
      }
    >
      <Screen
        title={routine ? 'Edit routine' : 'New routine'}
        back={paths.home()}
        colour={colour}
        action={
          <>
            {share}
            {putAwayButton}
          </>
        }
        above={
          routine && (
            <Unfold open={sharing} from={shareButton}>
              <ShareCard
                routine={routine}
                exercises={exercises}
                unsaved={unsaved}
                // It stays in the editor.
                onSave={saveDraft}
                onKeyDown={closeSharingOnEscape}
              />
            </Unfold>
          )
        }
        aside={aside}
        wideAside
      >
        {/* Only while a new Routine is still empty. */}
        {!routine && prescriptions.length === 0 && <PlansInNewRoutine />}
        {!routine && prescriptions.length === 0 && <PasteShared />}
        {plan && (
          <p className="flex flex-col">
            <PlanName routineId={routine?.id} />
            <span className="text-sm text-muted">Shown with the sets of week {week ?? 1}</span>
          </p>
        )}
        <div className="flex items-end gap-2">
          <RoutineBadgeButton
            ref={lookButton}
            name="Icon and colour"
            icon={icon}
            colour={colour}
            onClick={() => choose('look')}
          />
          <div className="min-w-0 flex-1">
            <TextField
              label="Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
        </div>
        {nameMissing && !name.trim() && <Alert>Give the routine a name.</Alert>}

        {prescriptions.length > 0 && (
          <ReorderList
            label="Exercises"
            tone="card"
            items={rows}
            onMove={(moved, target, position) =>
              setPrescriptions((current) => move(current, moved, target, position))
            }
          >
            {(row) => (
              <ListRow
                data-row={row.id}
                aria-current={desktop && row.id === openId ? 'true' : undefined}
                className="min-w-0 flex-1 lg:cursor-grab"
                onClick={() => choose({ id: row.id })}
              >
                <span className="font-bold break-words">{row.name}</span>
                <span className="text-muted">{row.dose}</span>
              </ListRow>
            )}
          </ReorderList>
        )}

        <div className="flex justify-center">
          <Button
            ref={addButton}
            name="Add exercise"
            Icon={Plus}
            wordOnDesktop
            onClick={() => choose('add')}
          />
        </div>
        {error && <Alert>{error}</Alert>}
        <Button
          name="Save routine"
          shape="wide"
          Icon={Check}
          variant="routine"
          wordOnDesktop
          onClick={() => void saveDraft(() => navigate(paths.home()))}
        />
      </Screen>
    </WeekSets>
  )
}
