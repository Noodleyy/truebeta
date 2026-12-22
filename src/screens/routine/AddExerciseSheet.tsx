import { Plus } from 'lucide-react'
import { useState } from 'react'
import { createExercise, type Exercise, type MeasureType } from '../../data/exercises.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { ChoiceGroup } from '../../ui/ChoiceGroup.tsx'
import { ListRow } from '../../ui/ListRow.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { useSave } from '../useSave.ts'
import { measureTypes } from './measureTypes.ts'

const choices = (['reps', 'seconds'] as const).map((value) => ({ value, ...measureTypes[value] }))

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
              <ListRow onClick={() => onPick(exercise)} className="font-bold break-words">
                {exercise.name}
              </ListRow>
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
        <ChoiceGroup
          legend="Measure type"
          choices={choices}
          value={measureType}
          onChange={setMeasureType}
        />
        {error && <Alert>{error}</Alert>}
        <IconButton type="submit" name="Create exercise" Icon={Plus} variant="primary" />
      </form>
    </Sheet>
  )
}
