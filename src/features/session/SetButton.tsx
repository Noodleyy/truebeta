import { clsx } from 'clsx'
import { useState, type ReactNode, type Ref } from 'react'
import { motionLevel } from '../../ui/motion.ts'
import { shortcutTarget } from './shortcutTarget.ts'

/** A place for a Set, with the outline of a hold (docs/ui.md). */
export function SetButton({
  ref,
  sessionExerciseId,
  colour,
  name,
  logged,
  selected,
  onClick,
  children,
}: {
  ref?: Ref<HTMLButtonElement> | undefined
  /** Whose Set it shows now: the same button goes on to show that of another Exercise. */
  sessionExerciseId: string
  /** Which of the three Palette colours, in turn. */
  colour: 1 | 2 | 3
  name: string
  logged: boolean
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  // It pops when its Set becomes logged while on screen, not when it appears logged.
  const [shown, setShown] = useState({ sessionExerciseId, logged })
  const [pops, setPops] = useState(false)
  if (shown.sessionExerciseId !== sessionExerciseId || shown.logged !== logged) {
    setShown({ sessionExerciseId, logged })
    // Not kept for later: without the movement now, there is none when the level changes.
    setPops(shown.sessionExerciseId === sessionExerciseId && logged && motionLevel() === 'full')
  }
  return (
    <button
      ref={ref}
      type="button"
      {...shortcutTarget('set')}
      aria-label={name}
      aria-current={selected}
      data-trio={colour}
      onClick={onClick}
      // Once, also when the screen crosses 1024 px and back later.
      onAnimationEnd={() => setPops(false)}
      className={clsx(
        pops && 'motion-full:animate-pop',
        'size-12 cursor-pointer rounded-hold border-2 font-bold tabular-nums',
        'border-trio-line',
        logged ? 'bg-trio text-on-trio' : 'bg-trio/20 text-text',
        selected && 'ring-2 ring-trio-line ring-offset-4 ring-offset-surface',
      )}
    >
      {children}
    </button>
  )
}
