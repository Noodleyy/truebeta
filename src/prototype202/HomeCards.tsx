// PROTOTYPE for ticket 202, throwaway. The card on Home, in three versions, and the row in Progress.
import { ChevronRight, Play } from 'lucide-react'
import { Link } from 'react-router'
import { RoutineBadge } from '../domain-ui/RoutineBadge.tsx'
import { optionWith, parts, useMaking } from '../prototype206/plan.ts'
import { IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { StartButton } from './Blocks.tsx'
import { useOptions } from './options.ts'
import { Fan } from './Picture.tsx'
import { date, degrees, doWorkout, statusText, touchText, useStore } from './store.ts'

const colour = 2

/** `place` is where it stands: below the Plans with a pancake plan, at the bottom without. */
export function PancakeHome({ place }: { place: 'plans' | 'bottom' }) {
  const { saved } = useMaking()
  const store = useStore()
  const { card } = useOptions()
  const withPlan = Boolean(saved) && !store.archived
  if (import.meta.env.MODE === 'test') return null
  if (withPlan !== (place === 'plans')) return null
  if (!withPlan) return <WithoutPlan />
  if (card === '2') return <Large />
  return <Row withAngle={card === '3'} />
}

function latestText(store: ReturnType<typeof useStore>) {
  const latest = store.measurements[0]
  if (!latest) return undefined
  return latest.angle === undefined ? touchText(latest) : degrees(latest.angle)
}

function WithoutPlan() {
  const store = useStore()
  const { card } = useOptions()
  const latest = store.measurements[0]
  return (
    <Card>
      <ListLink to="/pancake" row>
        {card === '3' && latest?.angle !== undefined ? (
          <Fan measurements={store.measurements} labels={false} className="w-16! shrink-0" />
        ) : (
          <RoutineBadge icon="flexibility" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Pancake</span>
          <span className="block text-muted">
            {latest
              ? `${latestText(store)} on ${date(latest)}`
              : 'Measure how deep you get, or make a plan'}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </ListLink>
    </Card>
  )
}

function Row({ withAngle }: { withAngle: boolean }) {
  const store = useStore()
  const { main, then, welcome } = statusText(store)
  const latest = store.measurements[0]
  return (
    <Card data-routine-colour={colour} className="flex items-center gap-2 pr-2">
      <ListLink to="/pancake" row className="min-w-0 flex-1">
        {withAngle && latest?.angle !== undefined ? (
          <Fan measurements={store.measurements} labels={false} className="w-20! shrink-0" />
        ) : (
          <RoutineBadge icon="flexibility" colour={colour} />
        )}
        <span className="min-w-0">
          <span className="block font-bold">
            Pancake
            {withAngle && latest && <span> · {latestText(store)}</span>}
          </span>
          {main && <span className="block text-muted">{main}</span>}
          {then && (
            <span className="block text-muted">{then[0]!.toUpperCase() + then.slice(1)}</span>
          )}
          {welcome && <span className="block">{welcome}</span>}
        </span>
      </ListLink>
      <IconButton name="Start Pancake" Icon={Play} variant="routine" onClick={doWorkout} />
    </Card>
  )
}

function Large() {
  const store = useStore()
  const { saved, extra } = useMaking()
  const { main, then, welcome } = statusText(store)
  return (
    <Card
      data-routine-colour={colour}
      className="flex flex-col gap-3 border-2 border-routine-line p-4"
    >
      <Link to="/pancake" className="flex items-center gap-3 rounded-hold-wide">
        <RoutineBadge icon="flexibility" colour={colour} />
        <span className="min-w-0 flex-1">
          <span className="block text-2xl font-bold">Pancake</span>
          {main && (
            <span className="block text-muted">
              {main}
              {then && ` · ${then}`}
            </span>
          )}
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Link>
      {welcome && <p>{welcome}</p>}
      <ul className="flex flex-col gap-1">
        {parts.map(({ id }) => {
          const slot = saved?.[id]
          if (!slot || slot.id === 'none') return null
          return (
            <li key={id} className="flex flex-wrap justify-between gap-x-3">
              <span className="min-w-0 font-bold">{optionWith(slot.id).name}</span>
              <span className="text-muted">{optionWith(slot.id).dose}</span>
            </li>
          )
        })}
        {extra.map((name) => (
          <li key={name} className="flex flex-wrap justify-between gap-x-3">
            <span className="min-w-0 font-bold">{name}</span>
            <span className="text-muted">3 × 20 s</span>
          </li>
        ))}
      </ul>
      <StartButton />
    </Card>
  )
}

/** In Progress, above the Exercises. It leads to the Pancake page: the chart is only there. */
export function PancakeProgress() {
  const store = useStore()
  const { progress } = useOptions()
  const latest = store.measurements[0]
  if (progress === 'no' || !latest) return null
  return (
    <Card>
      <ListLink to="/pancake" row>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Pancake</span>
          <span className="block text-muted">
            {latestText(store)}
            {latest.angle !== undefined &&
              latest.touch.length > 0 &&
              `, ${touchText(latest).toLowerCase()}`}
          </span>
        </span>
        <Fan measurements={store.measurements} labels={false} className="w-20! shrink-0" />
      </ListLink>
    </Card>
  )
}
