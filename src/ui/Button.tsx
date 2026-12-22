import { clsx } from 'clsx'
import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { buttonClass, type ButtonVariant } from './buttonClass.ts'

/** A button with an icon and no visible word, so it needs a `name`. */
export function IconButton({
  name,
  Icon,
  variant = 'secondary',
  className,
  type = 'button',
  ...props
}: Omit<ComponentProps<'button'>, 'name' | 'children'> & {
  name: string
  Icon: LucideIcon
  variant?: ButtonVariant
}) {
  return (
    <button
      type={type}
      aria-label={name}
      className={clsx(buttonClass(variant), 'shrink-0', className)}
      {...props}
    >
      <Icon aria-hidden className="size-6" />
    </button>
  )
}
