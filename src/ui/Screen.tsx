import { ArrowLeft } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import type { RoutineColour } from '../data/routineLook.ts'
import { IconLink } from './IconLink.tsx'

export function Screen({
  title,
  back,
  action,
  colour,
  children,
}: {
  title: string
  /** Where the back button leads, for a screen below a tab. */
  back?: string
  /** A link or button at the end of the header. */
  action?: ReactNode
  /** The Routine colour of the screen's Routine, if it has one. */
  colour?: RoutineColour | undefined
  children?: ReactNode
}) {
  useEffect(() => {
    document.title = `${title} – Training Tracker`
  }, [title])

  return (
    <main
      data-routine-colour={colour}
      className="flex flex-1 flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4"
    >
      <header className="flex items-center gap-2">
        {back !== undefined && <IconLink to={back} name="Back" Icon={ArrowLeft} />}
        <h1 className="min-w-0 flex-1 text-2xl font-bold break-words">{title}</h1>
        {action}
      </header>
      {children}
    </main>
  )
}
