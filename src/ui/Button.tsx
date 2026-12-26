import { clsx } from 'clsx'
import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { buttonClass, type ButtonShape, type ButtonVariant } from './buttonClass.ts'
import { Tooltipped } from './Tooltipped.tsx'
import { useDesktop } from './useDesktop.ts'

/** A button with an icon and a value, such as "10 kg". Its `name` says what the value is. */
export function Button({
  name,
  Icon,
  variant = 'secondary',
  className,
  shape,
  type = 'button',
  children,
  wordOnDesktop = false,
  ...props
}: Omit<ComponentProps<'button'>, 'name'> & {
  name: string
  Icon: LucideIcon
  variant?: ButtonVariant
  /** Without it, round for an icon alone and wide with a value. */
  shape?: ButtonShape
  /** Shows the name beside the icon from 1024 px. */
  wordOnDesktop?: boolean
}) {
  const desktop = useDesktop()
  const worded = Boolean(children) || (wordOnDesktop && desktop)
  return (
    <Tooltipped text={name} off={worded}>
      <button
        type={type}
        aria-label={name}
        className={clsx(
          buttonClass(variant, shape ?? (children ? 'wide' : 'round')),
          'shrink-0',
          wordOnDesktop && 'lg:rounded-hold-wide lg:px-4',
          className,
        )}
        {...props}
      >
        <Icon aria-hidden className="size-6" />
        {children}
        {wordOnDesktop && <span className="hidden lg:inline">{name}</span>}
      </button>
    </Tooltipped>
  )
}

/** A button with an icon and no visible word, so it needs a `name`. */
export function IconButton(props: Omit<ComponentProps<typeof Button>, 'children'>) {
  return <Button {...props} />
}
