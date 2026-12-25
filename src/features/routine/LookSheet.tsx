import { clsx } from 'clsx'
import { Check } from 'lucide-react'
import {
  routineColours,
  routineIcons,
  type RoutineColour,
  type RoutineIcon,
} from '../../data/routineLook.ts'
import { SwatchGroup } from '../../ui/SwatchGroup.tsx'
import { routineIconLooks } from '../../domain-ui/routineIcons.ts'
import { Sheet } from '../../ui/Sheet.tsx'

/** Of the palette in use (docs/colours.md): another palette needs other names. */
const colourNames: Record<RoutineColour, string> = {
  1: 'Orange',
  2: 'Magenta',
  3: 'Violet',
  4: 'Salmon',
  5: 'Blue',
  6: 'Pink',
}

/** The icon and Routine colour of the draft, changed as soon as they are chosen. */
export function LookSheet({
  icon,
  colour,
  onIcon,
  onColour,
  onClose,
}: {
  icon: RoutineIcon
  colour: RoutineColour
  onIcon: (icon: RoutineIcon) => void
  onColour: (colour: RoutineColour) => void
  onClose: () => void
}) {
  return (
    <Sheet title="Icon and colour" onClose={onClose}>
      <SwatchGroup legend="Icon" values={routineIcons} value={icon} onChange={onIcon}>
        {(each, selected) => {
          const { Icon, label } = routineIconLooks[each]
          return (
            <span
              className={clsx(
                'relative flex size-14 items-center justify-center rounded-[inherit]',
                selected ? 'routine-shape' : 'border-2 border-edge',
              )}
            >
              <Icon aria-hidden className="size-6" />
              {selected && (
                <Check
                  aria-hidden
                  className="absolute -right-1 -bottom-1 size-5 rounded-full bg-text p-0.5 text-card"
                />
              )}
              <span className="sr-only">{label}</span>
            </span>
          )
        }}
      </SwatchGroup>
      <SwatchGroup legend="Colour" values={routineColours} value={colour} onChange={onColour}>
        {(each, selected) => (
          <span
            data-routine-colour={each}
            className="flex size-14 items-center justify-center rounded-[inherit] routine-shape"
          >
            {selected && <Check aria-hidden className="size-6" />}
            <span className="sr-only">{colourNames[each]}</span>
          </span>
        )}
      </SwatchGroup>
    </Sheet>
  )
}
