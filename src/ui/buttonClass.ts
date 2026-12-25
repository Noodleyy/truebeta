import { clsx } from 'clsx'

/** `routine` is the main button in the Routine colour, or `accent` without a Routine. */
export type ButtonVariant = 'primary' | 'routine' | 'secondary' | 'quiet' | 'danger'

/** `round` for a small square icon button, `wide` for one with a word or stretched in its place. */
export type ButtonShape = 'round' | 'wide'

export function buttonClass(variant: ButtonVariant, shape: ButtonShape = 'round') {
  return clsx(
    'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 font-bold',
    shape === 'round' ? 'rounded-hold' : 'rounded-hold-wide',
    'aria-disabled:cursor-default aria-disabled:opacity-50',
    variant === 'primary' && 'bg-accent text-on-accent',
    variant === 'routine' && 'border-2 border-routine-line bg-routine text-on-routine',
    variant === 'secondary' && 'bg-fill text-text',
    variant === 'quiet' && 'text-text',
    variant === 'danger' && 'bg-fill text-danger',
  )
}
