import { clsx } from 'clsx'
import type { ComponentProps } from 'react'

/** A whole row of a list as one button. */
export function ListRow({ className, ...props }: Omit<ComponentProps<'button'>, 'type'>) {
  return (
    <button
      type="button"
      data-press-row
      className={clsx(
        'flex min-h-14 w-full cursor-pointer flex-col items-start justify-center px-4 py-2 text-left -outline-offset-2',
        className,
      )}
      {...props}
    />
  )
}
