import type { EarlierCycle } from '../../data/cycleChanges.ts'
import { formatDay } from '../../data/formatDay.ts'
import { Subheading } from '../../domain-ui/Screen.tsx'
import { WhatChanged } from '../../domain-ui/WhatChanged.tsx'
import { Disclosure } from '../../ui/Disclosure.tsx'

/** Such as "4 Jan 2027 – 8 Feb 2027", or one day. */
function describeDates({ from, to }: EarlierCycle) {
  const [first, last] = [formatDay(from), formatDay(to)]
  return first === last ? first : `${first} – ${last}`
}

/** Each opens to what changed in it. */
export function EarlierCycles({ cycles }: { cycles: EarlierCycle[] }) {
  if (cycles.length === 0) return null
  return (
    <section className="flex flex-col gap-3">
      <Subheading className="text-lg font-bold">Earlier cycles</Subheading>
      {cycles.map((cycle) => (
        <Disclosure
          key={cycle.id}
          summary={
            <span className="flex min-w-0 flex-col py-2">
              <span className="text-text">{describeDates(cycle)}</span>
              <span className="font-normal">
                {cycle.ended === 'finished' ? 'Finished' : `Stopped in week ${cycle.week}`}
              </span>
            </span>
          }
        >
          <div className="border-t border-edge">
            <WhatChanged changes={cycle.changes} />
          </div>
        </Disclosure>
      ))}
    </section>
  )
}
