import { clsx } from 'clsx'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClass, type ButtonVariant } from './buttonClass.ts'

export function IconLink({
  to,
  name,
  Icon,
  variant = 'quiet',
  state,
}: {
  to: string
  name: string
  Icon: LucideIcon
  variant?: ButtonVariant
  /** For the screen it leads to. */
  state?: unknown
}) {
  return (
    <Link
      to={to}
      state={state}
      aria-label={name}
      className={clsx(buttonClass(variant), 'size-12 shrink-0')}
    >
      <Icon aria-hidden className="size-6" />
    </Link>
  )
}
