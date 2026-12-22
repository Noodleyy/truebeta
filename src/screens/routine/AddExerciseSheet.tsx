import { Plus, Repeat, Timer } from 'lucide-react'
import { useState } from 'react'
import { createExercise, type Exercise, type MeasureType } from '../../data/exercises.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { useSave } from '../useSave.ts'

const measureTypes = [
  { value: 'reps', label: 'Reps', Icon: Repeat },
  { value: 'seconds', label: 'Seconds', Icon: Timer },
] as const

export function AddExerciseSheet({
  exercises,
  onPick,
  onClose,
}: {
  exercises: Exercise[]
  onPick: (exercise: Exercise) => void
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [measureType, setMeasureType] = useState<MeasureType>('reps')
  const [nameMissing, setNameMissing] = useState(false)

  const { error, save } = useSave()

  const create = async () => {
    if (!name.trim()) return setNameMissing(true)
    const fields = { name: name.trim(), measureType }
    await save(async () => {
      onPick(await createExercise(fields))
    })
  }

  return (
    <Sheet title="Add exercise" onClose={onClose}>
      {exercises.length > 0 && (
        <ul aria-label="Your exercises" className="divide-y divide-edge rounded-2xl bg-fill">
          {exercises.map((exercise) => (
            <li key={exercise.id}>
              <button
                type="button"
                onClick={() => onPick(exercise)}
                className="min-h-12 w-full cursor-pointer px-4 text-left font-bold break-words -outline-offset-2"
              >
                {exercise.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void create()
        }}
      >
        <TextField
          label="New exercise"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {nameMissing && !name.trim() && <Alert>Give the exercise a name.</Alert>}
        <fieldset className="flex gap-2">
          <legend className="sr-only">Measure type</legend>
          {measureTypes.map(({ value, label, Icon }) => (
            <label
              key={value}
              className="flex min-h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-edge font-bold has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="measureType"
                checked={measureType === value}
                onChange={() => setMeasureType(value)}
                className="accent-accent"
              />
              <Icon aria-hidden className="size-6" />
              {label}
            </label>
          ))}
        </fieldset>
        {error && <Alert>{error}</Alert>}
        <IconButton type="submit" name="Create exercise" Icon={Plus} variant="primary" />
      </form>
    </Sheet>
  )
}
