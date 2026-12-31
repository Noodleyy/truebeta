/* eslint-disable */
// PROTOTYPE for ticket 138, throwaway. The hint outside the logging screen, where it cannot be accepted.
import { useExercises } from '../data/exercises.ts'
import type { Prescription, Routine } from '../data/routines.ts'
import { useRoutines } from '../data/routines.ts'
import type { Session } from '../data/sessions.ts'
import { Subheading } from '../domain-ui/Screen.tsx'
import { Card } from '../ui/Card.tsx'
import { Arrow } from './LogHint.tsx'
import type { Hint } from './rules.ts'
import { useHintRules, useHints } from './state.ts'
import { reason, target, title } from './words.ts'

const short = (h: Hint) => target(h) ?? 'Make it harder'

/** The hints of these Prescriptions, each Exercise with the same range once. */
function useHintsOf(prescriptions: Prescription[], shown: boolean) {
  const rules = useHintRules()
  if (!shown || !rules) return []
  const seen = new Set<string>()
  return prescriptions.flatMap((p) => {
    const key = `${p.exerciseId} ${p.amount.min} ${p.amount.max}`
    const hint = seen.has(key) ? undefined : rules.hint(p)
    seen.add(key)
    return hint ? [{ ...hint, prescriptionId: p.id }] : []
  })
}

/** A: after a Session, what comes next time. */
export function NextTime({ session }: { session: Session }) {
  const { variant } = useHints()
  const rules = useHintRules()
  const hints = useHintsOf(session.prescriptions, variant.else === 'A')
  if (hints.length === 0 || rules?.isDeload(session.id)) return null
  return (
    <section className="flex flex-col gap-2">
      <Subheading className="font-bold">Next time</Subheading>
      <Card as="ul" className="divide-y divide-edge">
        {hints.map((h) => (
          <li key={h.prescriptionId} className="flex items-center gap-3 px-4 py-2">
            <Arrow up={h.up} />
            <span className="flex min-w-0 flex-col">
              <span className="font-bold break-words">{h.exercise.name}</span>
              <span className="text-muted">
                {target(h) ? `${h.fromName} → ${target(h)}` : title(h)}
              </span>
            </span>
          </li>
        ))}
      </Card>
      <p className="text-sm text-muted">You choose it when you do this again.</p>
    </section>
  )
}

/** B: below the name of a Routine on Home. */
export function RoutineHint({ routine }: { routine: Routine }) {
  const { variant } = useHints()
  const hints = useHintsOf(routine.prescriptions, variant.else === 'B')
  const ups = hints.filter((h) => h.up).length
  const downs = hints.length - ups
  if (hints.length === 0) return null
  return (
    <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
      {ups > 0 && (
        <span className="flex items-center gap-1">
          <Arrow up className="size-4" /> {ups} to go up
        </span>
      )}
      {downs > 0 && (
        <span className="flex items-center gap-1">
          <Arrow up={false} className="size-4" /> {downs} to go easier
        </span>
      )}
    </span>
  )
}
/** B: beside an Exercise on the large card, and in the list during a Session. */
export function ExerciseHint({ prescription }: { prescription: Prescription | undefined }) {
  const { variant } = useHints()
  const [hint] = useHintsOf(prescription ? [prescription] : [], variant.else === 'B')
  if (!hint) return null
  return (
    <span className="flex w-full items-center gap-1 text-sm text-muted">
      <Arrow up={hint.up} className="size-4" /> {title(hint)}
    </span>
  )
}

/** C: in Progress, for each range that has one. */
export function ProgressHint({
  exerciseId,
  large = false,
}: {
  exerciseId: string
  large?: boolean
}) {
  const { variant } = useHints()
  const routines = useRoutines()
  const exercises = useExercises()
  const hints = useHintsOf(
    (routines ?? [])
      .filter((r) => !r.archived)
      .flatMap((r) => r.prescriptions)
      .filter((p) => p.exerciseId === exerciseId),
    variant.else === 'C',
  )
  if (!exercises || hints.length === 0) return null
  if (!large)
    return (
      <span className="flex items-center gap-1 text-sm text-muted">
        <Arrow up={hints[0]!.up} className="size-4" /> {short(hints[0]!)}
      </span>
    )
  return hints.map((h) => (
    <Card key={h.prescriptionId} className="flex items-center gap-3 p-4">
      <Arrow up={h.up} />
      <div>
        <p className="font-bold">
          {title(h)} {target(h) && `${h.fromName} → ${target(h)}`}
        </p>
        <p className="text-sm text-muted">{reason(h)}</p>
        <p className="text-sm text-muted">You choose it when you do this again.</p>
      </div>
    </Card>
  ))
}
