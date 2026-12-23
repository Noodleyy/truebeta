import { clsx } from 'clsx'
import type { ComponentProps } from 'react'
import { Link } from 'react-router'

/** A whole row of a list as one link. */
export function ListLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={clsx(
        'flex min-h-14 flex-col items-start justify-center px-4 py-2 -outline-offset-2',
        className,
      )}
      {...props}
    />
  )
}
