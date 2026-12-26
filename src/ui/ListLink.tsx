import { clsx } from 'clsx'
import type { ComponentProps } from 'react'
import { Link } from 'react-router'

/** A whole row of a list as one link. */
export function ListLink({
  row = false,
  className,
  ...props
}: ComponentProps<typeof Link> & {
  /** Its parts side by side, such as an icon before a name. */
  row?: boolean
}) {
  return (
    <Link
      data-press-row
      className={clsx(
        // The outline of the card it is in, if any, so that its focus outline follows.
        'flex min-h-14 rounded-[inherit] px-4 py-2 -outline-offset-2',
        row ? 'items-center gap-3' : 'flex-col items-start justify-center',
        // The row of what is shown beside its list. Forced colours drop fill and ring.
        'aria-[current=true]:bg-fill aria-[current=true]:inset-ring-2 aria-[current=true]:inset-ring-accent forced-colors:aria-[current=true]:underline',
        className,
      )}
      {...props}
    />
  )
}
