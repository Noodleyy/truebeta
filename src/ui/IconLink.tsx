import { clsx } from 'clsx'
import type { LucideIcon } from 'lucide-react'
import type { MouseEvent } from 'react'
import { Link } from 'react-router'
import { buttonClass, type ButtonVariant } from './buttonClass.ts'
import { Tooltipped } from './Tooltipped.tsx'
import { useDesktop } from './useDesktop.ts'

export function IconLink({
  to,
  name,
  Icon,
  variant = 'quiet',
  state,
  wordOnDesktop = false,
  onClick,
}: {
  to: string
  name: string
  Icon: LucideIcon
  variant?: ButtonVariant
  /** For the screen it leads to. */
  state?: unknown
  /** Shows the name beside the icon from 1024 px. */
  wordOnDesktop?: boolean
  /** Before the link is followed: `preventDefault` keeps it from that. */
  onClick?: (event: MouseEvent) => void
}) {
  const desktop = useDesktop()
  return (
    <Tooltipped text={name} off={wordOnDesktop && desktop}>
      <Link
        to={to}
        state={state}
        {...(onClick && { onClick })}
        aria-label={name}
        className={clsx(
          buttonClass(variant),
          'size-12 shrink-0',
          wordOnDesktop && 'lg:w-auto lg:rounded-hold-wide lg:pr-4 lg:pl-3',
        )}
      >
        <Icon aria-hidden className="size-6" />
        {wordOnDesktop && <span className="hidden lg:inline">{name}</span>}
      </Link>
    </Tooltipped>
  )
}
