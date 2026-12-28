import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  addStep,
  moveSteps,
  removeStep,
  renameStep,
  useUsedSteps,
  type Exercise,
  type ProgressionStep,
} from '../../data/exercises.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { ReorderList } from '../../ui/ReorderList.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { useSave } from '../../ui/useSave.ts'

/** The Progression ladder of an Exercise. Every change is stored at once. */
export function LadderSheet({
  exercise,
  draftStepIds,
  onClose,
}: {
  exercise: Exercise
  /** Ids that a draft holds, which is not stored yet. */
  draftStepIds: Set<string>
  onClose?: (() => void) | undefined
}) {
  const ladder = exercise.ladder ?? []
  const used = useUsedSteps(exercise.id)
  const [name, setName] = useState('')
  const [renaming, setRenaming] = useState<ProgressionStep>()
  const [nameMissing, setNameMissing] = useState(false)
  const [refused, setRefused] = useState<string>()
  const { error, save, saveEach } = useSave()

  const reset = () => {
    setName('')
    setRenaming(undefined)
    setNameMissing(false)
    setRefused(undefined)
  }

  const submit = async () => {
    const typed = name.trim()
    if (!typed) return setNameMissing(true)
    await save(async () => {
      await (renaming ? renameStep(exercise.id, renaming.id, typed) : addStep(exercise.id, typed))
      reset()
    })
  }

  const remove = async (step: ProgressionStep) => {
    reset()
    // Still loading counts as used: better to refuse than to lose a step.
    if (!used || used.has(step.id) || draftStepIds.has(step.id)) return setRefused(step.name)
    await save(() => removeStep(exercise.id, step.id))
  }

  return (
    <Sheet title="Progression steps" onClose={onClose}>
      <p className="text-muted">{exercise.name}, easiest first</p>
      {ladder.length > 0 && (
        <ReorderList
          label="Steps"
          items={ladder}
          onMove={(moved, target, position) =>
            saveEach(() => moveSteps(exercise.id, moved, target, position))
          }
          actions={(step) => (
            <>
              <IconButton
                name={`Rename ${step.name}`}
                Icon={Pencil}
                variant="quiet"
                onClick={() => {
                  reset()
                  setRenaming(step)
                  setName(step.name)
                }}
              />
              <IconButton
                name={`Remove ${step.name}`}
                Icon={Trash2}
                variant="quiet"
                className="text-danger"
                onClick={() => void remove(step)}
              />
            </>
          )}
        />
      )}
      {refused !== undefined && (
        <Alert>{refused} is used in a routine or session, so it cannot be removed.</Alert>
      )}
      <form
        className="flex items-end gap-2"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className="flex-1">
          <TextField
            label={renaming ? `New name for ${renaming.name}` : 'New step'}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <IconButton
          type="submit"
          name={renaming ? 'Save name' : 'Add step'}
          Icon={renaming ? Check : Plus}
        />
      </form>
      {nameMissing && !name.trim() && <Alert>Give the step a name.</Alert>}
      {error && <Alert>{error}</Alert>}
    </Sheet>
  )
}
