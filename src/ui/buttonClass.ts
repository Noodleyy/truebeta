import { clsx } from 'clsx'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger'

export function buttonClass(variant: ButtonVariant) {
  return clsx(
    'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-2xl font-bold',
    'aria-disabled:cursor-default aria-disabled:opacity-50',
    variant === 'primary' && 'bg-accent text-on-accent',
    variant === 'secondary' && 'bg-fill text-text',
    variant === 'quiet' && 'text-text',
    variant === 'danger' && 'bg-fill text-danger',
  )
}
