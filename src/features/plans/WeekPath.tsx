import { clsx } from 'clsx'
import { Check, Feather } from 'lucide-react'
import type { Ref } from 'react'
import { Tooltipped } from '../../ui/Tooltipped.tsx'

/** The weeks of a Plan as holds on a route, going up and down. Choosing one shows it. */
export function WeekPath({
  weeks,
  current,
  shown,
  shownRef,
  onShow,
}: {
  weeks: number
  /** The week of the running Cycle, if there is one. */
  current: number | undefined
  shown: number
  /** The hold of the week that is shown. */
  shownRef: Ref<HTMLButtonElement>
  onShow: (week: number) => void
}) {
  return (
    <ol aria-label="Weeks of the plan" className="relative flex justify-between pt-1 pb-3">
      <span
        aria-hidden
        className="absolute inset-x-5 top-1/2 border-t-2 border-dashed border-edge"
      />
      {Array.from({ length: weeks }, (_, index) => index + 1).map((week) => {
        const passed = current !== undefined && week < current
        const now = week === current
        const deload = week === weeks
        const name = [`Week ${week}`, deload && 'deload', now && 'this week', passed && 'done']
          .filter(Boolean)
          .join(', ')
        return (
          <li key={week} className={clsx('relative', week % 2 === 0 && 'translate-y-2')}>
            {/* A number says which week it is, an icon alone does not. */}
            <Tooltipped text={name} off={!passed && !deload}>
              <button
                ref={week === shown ? shownRef : undefined}
                type="button"
                aria-label={name}
                aria-pressed={week === shown}
                onClick={() => onShow(week)}
                className={clsx(
                  'flex size-12 cursor-pointer items-center justify-center rounded-hold border-2 font-bold tabular-nums',
                  now && 'border-accent bg-accent text-on-accent',
                  passed && 'border-edge bg-fill',
                  !now && !passed && 'border-edge bg-card',
                  week === shown && 'outline-3 outline-offset-2 outline-accent',
                )}
              >
                {passed ? (
                  <Check aria-hidden className="size-5" strokeWidth={3} />
                ) : deload ? (
                  <Feather aria-hidden className="size-5" />
                ) : (
                  week
                )}
              </button>
            </Tooltipped>
          </li>
        )
      })}
    </ol>
  )
}
