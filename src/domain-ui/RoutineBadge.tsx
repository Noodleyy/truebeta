import { Shapes } from 'lucide-react'
import type { ComponentProps } from 'react'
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
      className="flex size-12 shrink-0 items-center justify-center rounded-hold routine-shape"
    >
      <Icon aria-hidden className="size-6" />
    </span>
  )
}

/** The badge as a button, such as to change what it shows. */
export function RoutineBadgeButton({
  name,
  onClick,
  ...badge
}: ComponentProps<typeof RoutineBadge> & { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={name}
      onClick={onClick}
      className="shrink-0 cursor-pointer rounded-hold"
    >
      <RoutineBadge {...badge} />
    </button>
  )
}
