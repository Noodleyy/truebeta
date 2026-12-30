import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import type { AddedState } from '../../domain-ui/added.ts'
import { cardClass } from '../../ui/cardClass.ts'

/** Says that a Shared Routine was added. It travels with the navigation, as what was put away does. */
export function AddedMessage() {
  const added = (useLocation().state as AddedState)?.added
  const [said, setSaid] = useState<string>()

  // A screen reader only hears a change of what is there, not what comes with a new screen.
  useEffect(() => {
    if (added === undefined) return
    const timer = setTimeout(() => setSaid(`“${added}” is added to your routines.`), 100)
    return () => clearTimeout(timer)
  }, [added])

  if (added === undefined) return null
  return (
    <p role="status" className={cardClass('card', 'min-h-14 px-4 py-4 font-bold break-words')}>
      {said}
    </p>
  )
}
