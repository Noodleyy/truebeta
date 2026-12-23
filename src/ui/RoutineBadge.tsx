import { Shapes } from 'lucide-react'
import type { RoutineColour, RoutineIcon } from '../data/routineLook.ts'
import { routineIconLooks } from './routineIcons.ts'

/**
 * A Routine's icon on its Routine colour. Decorative: the name next to it says which Routine it is.
 * Without a Routine it is a neutral shape on `accent`.
 */
export function RoutineBadge({
  icon,
  colour,
}: {
  icon?: RoutineIcon | undefined
  colour?: RoutineColour | undefined
}) {
  const Icon = icon ? routineIconLooks[icon].Icon : Shapes
  return (
    <span
      data-routine-colour={colour}
      className="flex size-12 shrink-0 items-center justify-center rounded-hold border-2 border-routine-line bg-routine text-on-routine"
    >
      <Icon aria-hidden className="size-6" />
    </span>
  )
}
