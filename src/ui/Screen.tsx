import { ArrowLeft } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { IconLink } from './IconLink.tsx'

export function Screen({
  title,
  back,
  action,
  children,
}: {
  title: string
  /** Where the back button leads, for a screen below a tab. */
  back?: string
  /** A link or button at the end of the header. */
  action?: ReactNode
  children?: ReactNode
}) {
  useEffect(() => {
    document.title = `${title} – Training Tracker`
  }, [title])

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
      <header className="flex items-center gap-2">
        {back !== undefined && <IconLink to={back} name="Back" Icon={ArrowLeft} />}
        <h1 className="text-2xl font-bold">{title}</h1>
        {action !== undefined && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </main>
  )
}
