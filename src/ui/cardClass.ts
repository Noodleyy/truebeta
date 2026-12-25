import { clsx } from 'clsx'

/** `fill` is for a card on a card, such as a list in a sheet. */
export type CardTone = 'card' | 'fill'

/** The look of a card, for what `Card` cannot wrap. */
export const cardClass = (tone: CardTone = 'card', className?: string) =>
  clsx('rounded-hold-wide', tone === 'fill' ? 'bg-fill' : 'bg-card', className)
