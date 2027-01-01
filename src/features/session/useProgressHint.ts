import { useState } from 'react'
import type { Exercise } from '../../data/exercises.ts'
import type { DoneOn } from '../../data/lastTime.ts'
import { progressHint } from '../../data/progressHint.ts'
import { useProgressHintsSwitch } from '../../data/progressHintsSwitch.ts'
import type { Prescription, Routine } from '../../data/routines.ts'
import {
  setAddedWeight,
  setStep,
  useSessions,
  type Session,
  type SessionExercise,
} from '../../data/sessions.ts'
import { describeValues } from '../../domain-ui/measureTypes.ts'
import { transitionWithin } from '../../ui/motion.ts'
import { describeOffer, describeReason } from './describeHint.ts'

/** What was accepted of one Session exercise, and how to go back. */
interface Taken {
  field: 'step' | 'addedWeight'
  from: DoneOn
  to: DoneOn
  back: string
  text: string
}

/**
 * Per Session exercise, for as long as the app is open, so that the way back is still there after
 * leaving the screen. Nothing of it is stored.
 */
const remembered = new Map<string, Taken | undefined>()

/**
 * The Progress hint of the Session exercise on screen, and what was accepted of it. Both are gone
 * once its first Set is logged, and there is none for an old Session that is being corrected.
 */
export function useProgressHint({
  session,
  current,
  exercise,
  prescription,
  routine,
  on,
  correcting,
  save,
  onChanged,
}: {
  session: Session
  current: SessionExercise
  exercise: Exercise | undefined
  /** The Session's own copy. */
  prescription: Prescription | undefined
  /** As it is now: it holds the choice for the hint. */
  routine: Routine | undefined
  on: DoneOn
  correcting: boolean
  save: (action: () => Promise<void>) => Promise<unknown>
  /** After accepting or going back: the number starts anew. */
  onChanged: () => void
}) {
  const sessions = useSessions()
  const [taken, setTaken] = useState(() => new Map(remembered))
  const [enabled] = useProgressHintsSwitch()
  // With the switch off there is no hint anywhere, also not what was accepted of one.
  const open = enabled && !correcting && current.sets.every((set) => set === null)
  if (!open || !exercise || !prescription || !sessions) return {}

  const move = (field: Taken['field'], to: DoneOn, then: Taken | undefined) =>
    save(() =>
      transitionWithin('set', async () => {
        if (field === 'step') await setStep(session.id, current.id, to.step!)
        else await setAddedWeight(session.id, current.id, to.addedWeight)
        remembered.set(current.id, then)
        setTaken(new Map(remembered))
        onChanged()
      }),
    )

  const last = taken.get(current.id)
  // Changed by hand since, it is not what was accepted any more.
  if (last && last.to.step === on.step && last.to.addedWeight === on.addedWeight) {
    return {
      // The number starts at the low end, also with a history on what was accepted.
      startAt: prescription.amount.min,
      accepted: {
        text: last.text,
        back: last.back,
        undo: () => move(last.field, last.from, undefined),
      },
    }
  }

  const hint = progressHint({
    sessions,
    exercise,
    range: prescription.amount,
    on,
    now: session.startedAt,
    deload: session.deload,
    choice: routine?.prescriptions.find((each) => each.id === prescription.id)?.progressHint,
  })
  if (!hint) return {}
  const reason = describeReason(hint, prescription.amount, exercise.measureType)
  const { to, direction } = hint
  if (!to) return { reason, harder: true }

  const { target, action, back } = describeOffer({ ...hint, to }, on, exercise)
  const field = 'step' in to ? ('step' as const) : ('addedWeight' as const)
  const next: DoneOn =
    'step' in to
      ? { ...on, step: to.step.id }
      : // Without weight there is none.
        { ...on, addedWeight: to.addedWeight || undefined }
  const from = describeValues([prescription.amount.min], exercise.measureType)
  const reaching = field === 'addedWeight' && next.addedWeight === undefined ? 'no weight' : target
  const text = `${direction === 'up' ? 'Up' : 'Down'} to ${reaching}, from ${from}`
  return {
    reason,
    offer: {
      field,
      direction,
      target,
      action,
      accept: () => move(field, next, { field, from: on, to: next, back, text }),
    },
  }
}

export type ShownHint = ReturnType<typeof useProgressHint>
