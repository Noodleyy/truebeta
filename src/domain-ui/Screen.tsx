import { ArrowLeft } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import type { RoutineColour } from '../data/routineLook.ts'
import { IconLink } from '../ui/IconLink.tsx'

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
    document.title = `${title} – TrueBeta`
  }, [title])

  return (
    <main
      data-routine-colour={colour}
      // In the desktop frame it is a surface of its own, with room below for a floating message.
      className="flex flex-1 flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 lg:in-data-frame:min-w-0 lg:in-data-frame:rounded-hold-surface lg:in-data-frame:bg-surface lg:in-data-frame:p-8 lg:has-data-floating:pb-28!"
    >
      {/* No box of its own below 1024 px. */}
      <div className="contents lg:in-data-frame:mx-auto lg:in-data-frame:flex lg:in-data-frame:w-full lg:in-data-frame:max-w-2xl lg:in-data-frame:flex-1 lg:in-data-frame:flex-col lg:in-data-frame:gap-4">
        <header className="flex items-center gap-2">
          {back !== undefined && <IconLink to={back} name="Back" Icon={ArrowLeft} wordOnDesktop />}
          <h1 className="min-w-0 flex-1 text-2xl font-bold break-words">{title}</h1>
          {action}
        </header>
        {children}
      </div>
    </main>
  )
}
