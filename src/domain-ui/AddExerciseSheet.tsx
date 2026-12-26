import { Archive, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { bringBack, putAway, useUsedIds, type PutAway } from '../data/archive.ts'
import { createExercise, type Exercise, type MeasureType } from '../data/exercises.ts'
import { Alert } from '../ui/Alert.tsx'
import { IconButton } from '../ui/Button.tsx'
import { ChoiceGroup } from '../ui/ChoiceGroup.tsx'
import { ListRow } from '../ui/ListRow.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { TextField } from '../ui/TextField.tsx'
import { UndoMessage } from '../ui/UndoMessage.tsx'
import { describePutAway } from './usePutAway.ts'
import { useSave } from '../ui/useSave.ts'
import { measureTypes } from './measureTypes.ts'
import { Card } from '../ui/Card.tsx'

const measureChoices = (['reps', 'seconds'] as const).map((value) => ({
  value,
  ...measureTypes[value],
}))

/** Choose an Exercise, or make one on the spot. */
export function AddExerciseSheet({
  title = 'Add exercise',
  exercises,
  onPick,
  onClose,
  fallbackFocus,
  draftIds,
}: {
  title?: string
  exercises: Exercise[]
  /** When it fails, the sheet says so. */
  onPick: (exercise: Exercise) => void | Promise<void>
  onClose?: (() => void) | undefined
  fallbackFocus?: RefObject<HTMLElement | null>
  /**
   * With it, Exercises can be archived and deleted here. It holds the ids that an unsaved draft
   * refers to.
   */
  draftIds?: Set<string>
}) {
  const [name, setName] = useState('')
  const [measureType, setMeasureType] = useState<MeasureType>('reps')
  const [nameMissing, setNameMissing] = useState(false)

  const { error, save } = useSave()
  const used = useUsedIds()
  const [putAwayHere, setPutAwayHere] = useState<PutAway>()
  const undoButton = useRef<HTMLButtonElement>(null)
  const offered = exercises.filter((exercise) => !exercise.archived)

  // The button that was pressed leaves with its row.
  useEffect(() => {
    if (putAwayHere) undoButton.current?.focus()
  }, [putAwayHere])

  const create = async () => {
    if (!name.trim()) return setNameMissing(true)
    const fields = { name: name.trim(), measureType }
    await save(async () => {
      await onPick(await createExercise(fields))
    })
  }

  const pick = (exercise: Exercise) =>
    save(async () => {
      await onPick(exercise)
    })

  const putExerciseAway = ({ id, name }: Exercise) =>
    save(async () => {
      setPutAwayHere(await putAway('exercise', id, name, { inDraft: draftIds?.has(id) ?? false }))
    })

  /** Not before it is known which of the two it is. */
  const putAwayButton = (exercise: Exercise) => {
    if (!draftIds || !used) return null
    const inUse = draftIds.has(exercise.id) || used.exercise.has(exercise.id)
    return (
      <IconButton
        name={`${inUse ? 'Archive' : 'Delete'} ${exercise.name}`}
        Icon={inUse ? Archive : Trash2}
        variant="quiet"
        onClick={() => void putExerciseAway(exercise)}
      />
    )
  }

  return (
    <Sheet title={title} onClose={onClose} fallbackFocus={fallbackFocus}>
      {draftIds && (
        <UndoMessage
          message={describePutAway(putAwayHere)}
          undoRef={undoButton}
          onUndo={async () => {
            if (!putAwayHere) return
            await bringBack(putAwayHere.kind, putAwayHere.id)
            setPutAwayHere(undefined)
          }}
        />
      )}
      {offered.length > 0 && (
        <Card
          as="ul"
          data-motion-list
          aria-label="Your exercises"
          className="divide-y divide-edge"
          tone="fill"
        >
          {offered.map((exercise) => (
            <li key={exercise.id} className="flex items-center pr-1">
              <ListRow
                onClick={() => void pick(exercise)}
                className="min-w-0 flex-1 font-bold break-words"
              >
                {exercise.name}
              </ListRow>
              {putAwayButton(exercise)}
            </li>
          ))}
        </Card>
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
          choices={measureChoices}
          value={measureType}
          onChange={setMeasureType}
        />
        {error && <Alert>{error}</Alert>}
        <IconButton
          type="submit"
          name="Create exercise"
          shape="wide"
          Icon={Plus}
          variant="primary"
        />
      </form>
    </Sheet>
  )
}
