import { clsx } from 'clsx'
import { Shapes } from 'lucide-react'
import type { ComponentProps, Ref } from 'react'
import type { RoutineColour, RoutineIcon } from '../data/routineLook.ts'
import { routineIconLooks } from './routineIcons.ts'
import { Tooltipped } from '../ui/Tooltipped.tsx'

/**
 * A Routine's icon on its Routine colour. Decorative: the name next to it says which Routine it is.
 * Without a Routine it is a neutral shape on `accent`.
 */
export function RoutineBadge({
  icon,
  colour,
  outline = 'rounded-hold',
}: {
  icon?: RoutineIcon | undefined
  colour?: RoutineColour | undefined
  /** The class of its outline, for when something around it already has one. */
  outline?: string
}) {
  const Icon = icon ? routineIconLooks[icon].Icon : Shapes
  return (
    <span
      data-routine-colour={colour}
      className={clsx('flex size-12 shrink-0 items-center justify-center routine-shape', outline)}
    >
      <Icon aria-hidden className="size-6" />
    </span>
  )
}

/** The badge as a button, such as to change what it shows. */
export function RoutineBadgeButton({
  name,
  onClick,
  ref,
  ...badge
}: Omit<ComponentProps<typeof RoutineBadge>, 'outline'> & {
  name: string
  onClick: () => void
  ref?: Ref<HTMLButtonElement>
}) {
  return (
    <Tooltipped text={name}>
      <button
        ref={ref}
        type="button"
        aria-label={name}
        onClick={onClick}
        className="shrink-0 cursor-pointer rounded-hold"
      >
        <RoutineBadge {...badge} outline="rounded-[inherit]" />
      </button>
    </Tooltipped>
  )
}
