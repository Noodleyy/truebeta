import { clsx } from 'clsx'
import { Check, Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useExercises, type Exercise } from '../../data/exercises.ts'
import { addEmptySet, logSet, useSession, type Session } from '../../data/sessions.ts'
import { paths } from '../../routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { NumberField } from '../../ui/NumberField.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { describeDose } from '../routine/dose.ts'
import { measureTypes } from '../routine/measureTypes.ts'
import { useSave } from '../useSave.ts'
import { nextEmpty, type Position } from './position.ts'
import { useSessionId } from './useSessionId.ts'

export function LogScreen() {
  const session = useSession(useSessionId())
  const exercises = useExercises()
  if (session === null) return <Navigate to={paths.home()} replace />
  if (!session || !exercises) return null
  // A Routine without Exercises leaves nothing to log.
  if (session.exercises.length === 0) return <Navigate to={paths.summary(session.id)} replace />
  return <Logger key={session.id} session={session} exercises={exercises} />
}

/** A whole number of at least one, or `undefined`. */
const toValue = (text: string) => (/^[1-9]\d*$/.test(text.trim()) ? Number(text) : undefined)

/** One Exercise fills the screen (docs/screens.md). */
function Logger({ session, exercises }: { session: Session; exercises: Exercise[] }) {
  const navigate = useNavigate()
  // Where to carry on is read from the Sets, so it survives a reload.
  const [position, setPosition] = useState<Position>(() => {
    const last = session.exercises.length - 1
    return (
      nextEmpty(session.exercises) ?? {
        exercise: last,
        set: session.exercises[last]!.sets.length - 1,
      }
    )
  })
  // A changed number, until it is confirmed. It belongs to one place only.
  const [draft, setDraft] = useState<{ place: string; text: string }>()
  const { error, save } = useSave()

  const current = session.exercises[position.exercise]!
  const exercise = exercises.find((each) => each.id === current.exerciseId)
  const prescription = session.prescriptions.find((each) => each.id === current.prescriptionId)
  if (!exercise || !prescription) return null

  const logged = current.sets[position.set]
  const measureType = logged?.measureType ?? exercise.measureType
  const unit = measureTypes[measureType].label
  // Only a suggestion: it is not data until it is confirmed.
  const suggestion = logged?.value ?? prescription.amount.min
  const place = `${current.id}:${position.set}`
  const text = draft?.place === place ? draft.text : String(suggestion)
  const value = toValue(text)
  const type = (next: string) => setDraft({ place, text: next })

  const confirm = async () => {
    if (value === undefined) return
    const set = { measureType, value }
    await save(async () => {
      await logSet(session.id, current.id, position.set, set)
      setDraft(undefined)
      const after = session.exercises.map((each) =>
        each.id === current.id ? { ...each, sets: each.sets.with(position.set, set) } : each,
      )
      const next = nextEmpty(after, position)
      if (next) setPosition(next)
      else await navigate(paths.summary(session.id))
    })
  }

  const addSet = () =>
    save(async () => {
      await addEmptySet(session.id, current.id)
      setPosition({ exercise: position.exercise, set: current.sets.length })
    })

  return (
    <Screen title={exercise.name} back={paths.home()}>
      <Progress current={position.exercise} total={session.exercises.length} />
      <p className="text-center text-muted">{describeDose(prescription, exercise.measureType)}</p>

      <form
        className="flex flex-1 flex-col items-center justify-between gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void confirm()
        }}
      >
        <div className="flex items-center justify-center gap-2">
          <IconButton
            name={`Decrease ${unit.toLowerCase()}`}
            Icon={Minus}
            onClick={() => type(String(Math.max(1, (value ?? suggestion) - 1)))}
          />
          <NumberField label={unit} value={text} onChange={(event) => type(event.target.value)} />
          <IconButton
            name={`Increase ${unit.toLowerCase()}`}
            Icon={Plus}
            onClick={() => type(String((value ?? suggestion) + 1))}
          />
        </div>
        {value === undefined && <Alert>Enter a whole number, at least 1.</Alert>}

        <div role="group" aria-label="Sets" className="flex flex-wrap justify-center gap-2">
          {current.sets.map((set, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Set ${index + 1}, ${
                set ? `${set.value} ${measureTypes[set.measureType].label.toLowerCase()}` : 'empty'
              }`}
              aria-current={index === position.set}
              onClick={() => setPosition({ exercise: position.exercise, set: index })}
              className={clsx(
                'size-12 cursor-pointer rounded-full border-2 font-bold tabular-nums',
                set ? 'border-accent bg-accent text-on-accent' : 'border-edge text-muted',
                index === position.set && 'ring-2 ring-accent ring-offset-4 ring-offset-surface',
              )}
            >
              {set ? set.value : index + 1}
            </button>
          ))}
          <IconButton
            name="Add set"
            Icon={Plus}
            variant="quiet"
            className="rounded-full border-2 border-dashed border-edge"
            onClick={() => void addSet()}
          />
        </div>

        {error && <Alert>{error}</Alert>}
        <IconButton
          type="submit"
          name="Log set"
          Icon={Check}
          variant="primary"
          className="min-h-16 w-full"
          // Not `disabled`: it stays focusable, so that it can be found and explained.
          aria-disabled={value === undefined}
        />
      </form>
    </Screen>
  )
}

/** The Exercises of the Session as segments, filled up to the one on screen. */
function Progress({ current, total }: { current: number; total: number }) {
  return (
    <div role="img" aria-label={`Exercise ${current + 1} of ${total}`} className="flex gap-1">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={clsx(
            'flex-1 rounded-full border-t-8',
            index <= current ? 'border-accent' : 'border-fill',
          )}
        />
      ))}
    </div>
  )
}
