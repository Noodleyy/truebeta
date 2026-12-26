import { clsx } from 'clsx'
import { ArrowLeft } from 'lucide-react'
import { createContext, useContext, useEffect, type ReactNode } from 'react'
import type { RoutineColour } from '../data/routineLook.ts'
import { IconLink } from '../ui/IconLink.tsx'
import { useBackButton } from './screenHistory.ts'

/** For a screen that is a part of another, such as the summary beside History (docs/screens.md). */
export interface Part {
  /** Of its heading: 2 for what stands beside the list in the same `<main>`, else 1. */
  level: 1 | 2
  /** Whether it names the document: only the part that the URL is for. */
  titled: boolean
}

export const PartContext = createContext<Part | undefined>(undefined)

/** Only what stands beside a list has level 2. There is nothing to go back to there, and no "Done". */
export const useBesideList = () => useContext(PartContext)?.level === 2

/** A heading one below that of the screen. */
export function Subheading({ className, children }: { className: string; children: ReactNode }) {
  const Heading = useContext(PartContext)?.level === 2 ? 'h3' : 'h2'
  return <Heading className={className}>{children}</Heading>
}

/** The `<main>` of a screen: the column, and in the desktop frame a surface of its own. */
export const mainClass =
  'flex flex-1 flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 lg:in-data-frame:min-w-0 lg:in-data-frame:rounded-hold-surface lg:in-data-frame:bg-surface'

/** The room around a single column in that surface, with room below for a floating message. */
export const surfacePadding = 'lg:in-data-frame:p-8 lg:has-data-floating:pb-28!'

const columnBase =
  'contents lg:in-data-frame:mx-auto lg:in-data-frame:flex lg:in-data-frame:w-full lg:in-data-frame:flex-1 lg:in-data-frame:flex-col lg:in-data-frame:gap-4'

/** A single column in the desktop frame, of at most 42rem. No box of its own below 1024 px. */
export const columnClass = `${columnBase} lg:in-data-frame:max-w-2xl`

export function Screen({
  title,
  back,
  action,
  colour,
  above,
  aside,
  wideAside = false,
  children,
}: {
  title: string
  /** Where the back button leads, for a screen below a tab. */
  back?: string
  /** A link or button at the end of the header. */
  action?: ReactNode
  /** The Routine colour of the screen's Routine, if it has one. */
  colour?: RoutineColour | undefined
  /** Below the header, over the full width also when there is a second column. */
  above?: ReactNode
  /**
   * A second column from 1024 px, of 20rem unless `wideAside`. A screen that has one passes `false` below that, so
   * that its content stays mounted across it.
   */
  aside?: ReactNode
  wideAside?: boolean
  children?: ReactNode
}) {
  const part = useContext(PartContext)
  const titled = part?.titled ?? true
  useEffect(() => {
    if (titled) document.title = `${title} – TrueBeta`
  }, [title, titled])
  const Heading = part?.level === 2 ? 'h2' : 'h1'
  const goBack = useBackButton(back ?? '')

  const content = (
    <>
      <header className="flex items-center gap-2">
        {back !== undefined && part?.level !== 2 && (
          <IconLink to={back} name="Back" Icon={ArrowLeft} onClick={goBack} wordOnDesktop />
        )}
        <Heading className="min-w-0 flex-1 text-2xl font-bold break-words">{title}</Heading>
        {action}
      </header>
      {above}
      {aside === undefined ? (
        children
      ) : (
        <div
          className={clsx(
            'contents lg:in-data-frame:grid lg:in-data-frame:flex-1 lg:in-data-frame:gap-6',
            wideAside
              ? 'lg:in-data-frame:grid-cols-[minmax(0,1fr)_24rem]'
              : 'lg:in-data-frame:grid-cols-[minmax(0,1fr)_20rem]',
          )}
        >
          <div className="contents lg:in-data-frame:flex lg:in-data-frame:min-w-0 lg:in-data-frame:flex-col lg:in-data-frame:gap-4">
            {children}
          </div>
          {aside}
        </div>
      )}
    </>
  )
  // The `<main>` is then around the parts.
  if (part) {
    return (
      <div data-routine-colour={colour} className="flex flex-1 flex-col gap-4">
        {content}
      </div>
    )
  }
  return (
    <main data-routine-colour={colour} className={clsx(mainClass, surfacePadding)}>
      <div
        // With an aside, the column of 42rem has it and the gap beside it.
        className={
          aside === undefined
            ? columnClass
            : clsx(
                columnBase,
                wideAside ? 'lg:in-data-frame:max-w-[67.5rem]' : 'lg:in-data-frame:max-w-[63.5rem]',
              )
        }
      >
        {content}
      </div>
    </main>
  )
}
