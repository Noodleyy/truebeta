import { Plus } from 'lucide-react'
import type { Ref } from 'react'
import type { SessionExercise } from '../../data/sessions.ts'
import { measureTypes } from '../../domain-ui/measureTypes.ts'
import { IconButton } from '../../ui/Button.tsx'
import { SetButton } from './SetButton.tsx'
import { trioColour } from './trioColour.ts'

/** The Sets of the Exercise on screen, and a way to add one. */
export function SetList({
  sessionExerciseId,
  sets,
  selected,
  selectedRef,
  onSelect,
  onAdd,
}: {
  /**
   * Whose Sets these are. The buttons stay when that changes, so that the focus keeps its button,
   * and the value of `data-motion-list` changes: whoever animates lists then takes it as another
   * list, not as a changed one.
   */
  sessionExerciseId: string
  sets: SessionExercise['sets']
  /** The index of the Set on screen. */
  selected: number
  selectedRef: Ref<HTMLButtonElement>
  onSelect: (index: number) => void
  onAdd: () => void
}) {
  return (
    <div
      role="group"
      aria-label="Sets"
      data-motion-list={sessionExerciseId}
      data-log="sets"
      className="flex flex-wrap justify-center gap-2"
    >
      {sets.map((set, index) => (
        <SetButton
          key={index}
          sessionExerciseId={sessionExerciseId}
          colour={trioColour(index)}
          ref={index === selected ? selectedRef : undefined}
          name={`Set ${index + 1}, ${
            set ? `${set.value} ${measureTypes[set.measureType].label.toLowerCase()}` : 'empty'
          }`}
          logged={set !== null}
          selected={index === selected}
          onClick={() => onSelect(index)}
        >
          {set ? set.value : index + 1}
        </SetButton>
      ))}
      {/* In a box of its own, so that its shape stays when a Set comes before it. */}
      <div>
        <IconButton
          name="Add set"
          Icon={Plus}
          variant="quiet"
          className="border-2 border-dashed border-edge"
          onClick={onAdd}
        />
      </div>
    </div>
  )
}
