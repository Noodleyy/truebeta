import { clsx } from 'clsx'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClass, type ButtonVariant } from './buttonClass.ts'

export function IconLink({
  to,
  name,
  Icon,
  variant = 'quiet',
}: {
  to: string
  name: string
  Icon: LucideIcon
  variant?: ButtonVariant
}) {
  return (
    <Link to={to} aria-label={name} className={clsx(buttonClass(variant), 'size-12 shrink-0')}>
      <Icon aria-hidden className="size-6" />
    </Link>
  )
}
