import { clsx } from 'clsx'
import { useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import { setLogged } from '../../ui/prototypeMotion.ts'
import { shortcutTarget } from './shortcutTarget.ts'

/** A place for a Set, with the outline of a hold (docs/ui.md). */
export function SetButton({
  ref,
  colour,
  name,
  logged,
  selected,
  onClick,
  children,
}: {
  ref?: Ref<HTMLButtonElement> | undefined
  /** Which of the three Palette colours, in turn. */
  colour: 1 | 2 | 3
  name: string
  logged: boolean
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  // PROTOTYPE: only when it becomes logged while on screen.
  const own = useRef<HTMLSpanElement>(null)
  const was = useRef(logged)
  useLayoutEffect(() => {
    const button = own.current?.closest('button')
    if (logged && !was.current && button) setLogged(button)
    was.current = logged
  }, [logged])
  return (
    <button
      ref={ref}
      type="button"
      {...shortcutTarget('set')}
      aria-label={name}
      aria-current={selected}
      data-trio={colour}
      onClick={onClick}
      className={clsx(
        'size-12 cursor-pointer rounded-hold border-2 font-bold tabular-nums',
        'border-trio-line',
        logged ? 'bg-trio text-on-trio' : 'bg-trio/20 text-text',
        selected && 'ring-2 ring-trio-line ring-offset-4 ring-offset-surface',
      )}
    >
      <span ref={own}>{children}</span>
    </button>
  )
}
