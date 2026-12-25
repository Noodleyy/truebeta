import { clsx } from 'clsx'
import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import {
  columnClass,
  mainClass,
  PartContext,
  surfacePadding,
  type Part,
} from '../domain-ui/Screen.tsx'
import { useDesktop } from '../ui/useDesktop.ts'

/**
 * A list and one of its items: a screen each on a phone, and from 1024 px side by side in one
 * `<main>` (docs/screens.md). Both keep their place in it, so that crossing that width, or choosing
 * a row, mounts neither anew.
 */
export function ListDetail({
  list,
  detail,
  urlId,
  ids,
  splits,
}: {
  /** With the id of the item beside it, whose row it marks. */
  list: (marked: string | undefined) => ReactNode
  detail: (id: string) => ReactNode
  /** The item that the URL names. Without one, a phone shows the list alone. */
  urlId: string | undefined
  /** The items that can stand beside the list when the URL names none, the first by default. */
  ids: string[]
  /** Whether there is a list to put beside an item. */
  splits: boolean
}) {
  const desktop = useDesktop()
  const { pathname } = useLocation()
  const split = desktop && splits

  // The item the athlete started on stays, also when another one becomes the first.
  const [held, setHeld] = useState<string>()
  if (urlId !== undefined && held !== undefined) setHeld(undefined)
  const shownId = urlId ?? (held !== undefined && ids.includes(held) ? held : ids[0])

  // What stood side by side stays mounted below 1024 px, out of sight, until the athlete moves on.
  const [splitAt, setSplitAt] = useState<string>()
  if (split && splitAt !== pathname) setSplitAt(pathname)
  const kept = splitAt === pathname

  const listShown = split || urlId === undefined
  const detailShown = split || urlId !== undefined
  const part = (level: Part['level'], titled: boolean): Part => ({
    level,
    titled,
    besideList: split && level === 2,
  })
  const hold = () => setHeld(shownId)

  return (
    <main
      className={clsx(
        mainClass,
        split
          ? 'lg:in-data-frame:grid lg:in-data-frame:grid-cols-[clamp(17rem,34%,22rem)_minmax(0,1fr)] lg:in-data-frame:gap-0 lg:in-data-frame:p-0'
          : surfacePadding,
      )}
    >
      {(listShown || kept) && (
        <div
          key="list"
          hidden={!listShown}
          className={
            split
              ? // In view while the page scrolls, and scrolls by itself.
                'z-10 flex flex-col self-start overflow-y-auto p-5 lg:in-data-frame:sticky lg:in-data-frame:top-5 lg:in-data-frame:max-h-[calc(100dvh-2.5rem)] lg:in-data-frame:in-has-data-floating:pb-28'
              : columnClass
          }
        >
          <PartContext value={part(1, listShown && (split ? urlId === undefined : true))}>
            {list(split ? shownId : undefined)}
          </PartContext>
        </div>
      )}
      {shownId !== undefined && (detailShown || kept) && (
        <div
          key="detail"
          hidden={!detailShown}
          className={
            split
              ? 'flex min-w-0 flex-col border-l border-edge p-8 lg:in-has-data-floating:pb-28'
              : columnClass
          }
          onFocus={hold}
          onPointerDown={hold}
        >
          <div className={split ? 'mx-auto flex w-full max-w-2xl flex-1 flex-col' : 'contents'}>
            <PartContext value={part(split ? 2 : 1, urlId !== undefined)}>
              {detail(shownId)}
            </PartContext>
          </div>
        </div>
      )}
    </main>
  )
}
