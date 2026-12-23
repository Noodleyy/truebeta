import { clsx } from 'clsx'

/** `routine` is the main button in the Routine colour, or `accent` without a Routine. */
export type ButtonVariant = 'primary' | 'routine' | 'secondary' | 'quiet' | 'danger'

export function buttonClass(variant: ButtonVariant) {
  return clsx(
    'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-2xl font-bold',
    'aria-disabled:cursor-default aria-disabled:opacity-50',
    variant === 'primary' && 'bg-accent text-on-accent',
    variant === 'routine' && 'border-2 border-routine-line bg-routine text-on-routine',
    variant === 'secondary' && 'bg-fill text-text',
    variant === 'quiet' && 'text-text',
    variant === 'danger' && 'bg-fill text-danger',
  )
}
