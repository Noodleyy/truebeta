// PROTOTYPE for ticket 136, throwaway. Three places to find the built-in plans.
import { Link } from 'react-router'
import { ChevronRight, Route as RouteIcon } from 'lucide-react'
import { Screen, Subheading } from '../domain-ui/Screen.tsx'
import { Card } from '../ui/Card.tsx'
import { IconLink } from '../ui/IconLink.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { Credit, PlanBadge } from './bits.tsx'
import { builtIns, type BuiltIn } from './plans.ts'
import { usePlans, usePrototype } from './state.ts'

const all = Object.values(builtIns)
const size = (b: BuiltIn) => `${b.weeks} weeks · ${b.routines.length} workouts a week`

function PlanCards({ plans }: { plans: BuiltIn[] }) {
  return (
    <ul aria-label="Training plans" className="flex flex-col gap-3">
      {plans.map((b) => (
        <Card as="li" key={b.key}>
          <ListLink to={`/plans/${b.key}`} row>
            <PlanBadge />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-bold break-words">{b.name}</span>
              <span className="text-muted">{size(b)}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </ListLink>
        </Card>
      ))}
    </ul>
  )
}

/** A: below the Routines on Home, those that were not added yet. */
export function PlansOnHome() {
  const { variant } = usePrototype()
  const mine = usePlans()
  if (variant.find !== 'A' || !mine) return null
  const left = all.filter((b) => !mine.some((v) => v.plan.key === b.key))
  if (left.length === 0) return null
  return (
    <section className="flex flex-col gap-3 pt-2">
      <Subheading className="text-lg font-bold">Training plans</Subheading>
      <PlanCards plans={left} />
    </section>
  )
}

/** B: at the top of a new Routine, while it is empty. */
export function PlansInNewRoutine() {
  const { variant } = usePrototype()
  if (variant.find !== 'B') return null
  return (
    <section className="flex flex-col gap-3">
      <Subheading className="text-lg font-bold">Start with a training plan</Subheading>
      <PlanCards plans={all} />
      <Subheading className="pt-2 text-lg font-bold">Or make your own routine</Subheading>
    </section>
  )
}

/** C: a button among the actions of Home. */
export function PlansButton() {
  const { variant } = usePrototype()
  if (variant.find !== 'C') return null
  return (
    <IconLink
      to="/plans"
      name="Training plans"
      Icon={RouteIcon}
      variant="secondary"
      wordOnDesktop
    />
  )
}
export function PlansForNewcomer() {
  const { variant } = usePrototype()
  if (variant.find !== 'C') return null
  return (
    <Card>
      <ListLink to="/plans" row>
        <PlanBadge />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">Follow a training plan</span>
          <span className="text-muted">Two for the front lever, ready to start</span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </ListLink>
    </Card>
  )
}

export function PlansScreen() {
  const mine = usePlans() ?? []
  return (
    <Screen title="Training plans" back="/">
      <p>Pick a plan, choose your exercises, and the app gives you the sets for each week.</p>
      <ul className="flex flex-col gap-4">
        {all.map((b) => {
          const own = mine.find((v) => v.plan.key === b.key)
          const total = Array.from({ length: b.weeks }, (_, w) =>
            b.routines.flatMap((r) => r.items).reduce((sum, [, sets]) => sum + sets[w]!, 0),
          )
          return (
            <Card as="li" key={b.key}>
              <Link to={`/plans/${b.key}`} className="flex flex-col gap-3 rounded-[inherit] p-4">
                <span className="flex items-center gap-3">
                  <PlanBadge />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-lg font-bold break-words">{b.name}</span>
                    <span className="text-muted">{size(b)}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0" />
                </span>
                <span>{b.short}</span>
                <span aria-hidden className="flex h-16 items-end gap-2">
                  {total.map((n, i) => (
                    <span
                      key={i}
                      className="flex flex-1 flex-col items-center gap-1 text-sm text-muted"
                    >
                      <span
                        className="w-full rounded-t-lg bg-accent"
                        style={{ height: `${n * 0.09}rem` }}
                      />
                      {i + 1}
                    </span>
                  ))}
                </span>
                <span className="text-sm text-muted">Sets in each week</span>
                {own && <span className="font-bold">You have this plan</span>}
              </Link>
            </Card>
          )
        })}
      </ul>
      <Credit />
    </Screen>
  )
}
