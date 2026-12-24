import { useEffect, useRef, type ReactNode } from 'react'

/** Takes the place of the button that was just used, and with it the focus. */
export function Answer({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <p ref={ref} tabIndex={-1} className="px-4 py-2 text-muted -outline-offset-2">
      {children}
    </p>
  )
}
