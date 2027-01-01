// PROTOTYPE for ticket 202, throwaway.
// What does the Pancake page look like? Three versions, on /pancake, chosen in the bar at the top.
import { clsx } from 'clsx'
import { ChevronRight, Images, Maximize2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { paths } from '../domain-ui/routes.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import { useMaking } from '../prototype206/plan.ts'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Disclosure } from '../ui/Disclosure.tsx'
import { useDesktop } from '../ui/useDesktop.ts'
import {
  AngleOverTime,
  ArchivedCard,
  Compared,
  Foot,
  MakePlanCard,
  MeasureButton,
  MeasureIntro,
  MeasurementRow,
  measurementPath,
  Messages,
  PlanActions,
  Recovered,
  RhythmRow,
  StartButton,
  Status,
  Stretches,
  SuggestionCard,
  TouchRow,
} from './Blocks.tsx'
import { useOptions } from './options.ts'
import { Fan, Picture } from './Picture.tsx'
import {
  date,
  degrees,
  shortDate,
  suggestionFor,
  useStore,
  weeksBetween,
  type Measurement,
} from './store.ts'

export function PancakePage() {
  const { page } = useOptions()
  if (page === 'B') return <PhotoFirst />
  if (page === 'C') return <TwoParts />
  return <WorkoutFirst />
}

const comparable = (all: Measurement[]) => all.filter(({ photo, points }) => photo ?? points)
function CompareButton({ className }: { className?: string }) {
  const { measurements } = useStore()
  const navigate = useNavigate()
  if (comparable(measurements).length < 2) return null
  return (
    <Button
      name="Compare"
      Icon={Images}
      shape="wide"
      className={clsx('px-4', className)}
      onClick={() => void navigate('/pancake/compare')}
    >
      Compare
    </Button>
  )
}
const usePlanState = () => {
  const { saved } = useMaking()
  const { archived } = useStore()
  return saved ? (archived ? 'archived' : 'plan') : 'none'
}
const NoPlan = ({ state }: { state: 'archived' | 'none' }) =>
  state === 'archived' ? <ArchivedCard /> : <MakePlanCard />

// --- A: the workout on top, everything about measuring below it or beside it ---

function WorkoutFirst() {
  const desktop = useDesktop()
  const plan = usePlanState()
  const { measurements } = useStore()
  const workout =
    plan === 'plan' ? (
      <section aria-label="Your plan" data-routine-colour={2} className="flex flex-col gap-3">
        <Status large />
        <Card className="overflow-hidden">
          <Stretches />
        </Card>
        <StartButton />
        <Recovered />
        <Card>
          <RhythmRow />
        </Card>
        <PlanActions />
      </section>
    ) : (
      <NoPlan state={plan} />
    )
  const measuring = <MeasuringA />
  // Without a plan, what was measured goes first.
  const swapped = plan !== 'plan' && measurements.length > 0
  return (
    <Screen
      title="Pancake"
      back={paths.home()}
      wideAside
      above={
        <>
          <Messages />
          <SuggestionCard />
        </>
      }
      aside={desktop && <div className="flex flex-col gap-4">{measuring}</div>}
    >
      {!desktop && swapped && measuring}
      {workout}
      {!desktop && !swapped && measuring}
      <Foot />
    </Screen>
  )
}
function MeasuringA() {
  const { measurements } = useStore()
  const [all, setAll] = useState(false)
  const latest = measurements[0]
  if (!latest) return <MeasureIntro />
  return (
    <section aria-label="Measurements" className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">How deep you get</h2>
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-4">
          <p className="text-5xl font-bold tabular-nums">
            {latest.angle === undefined ? '–' : degrees(latest.angle)}
          </p>
          <div className="min-w-0">
            <p className="text-muted">{date(latest)}</p>
            <Compared measurement={latest} />
          </div>
        </div>
        <TouchRow measurement={latest} />
      </Card>
      {measurements.length > 1 && <AngleOverTime measurements={measurements} />}
      <div className="flex gap-2">
        <MeasureButton className="flex-1" />
        <CompareButton className="flex-1" />
      </div>
      <Card as="ul" aria-label="Measurements" className="divide-y divide-edge">
        {measurements.slice(0, all ? undefined : 3).map((m) => (
          <li key={m.id}>
            <MeasurementRow measurement={m} />
          </li>
        ))}
        {!all && measurements.length > 3 && (
          <li>
            <button
              type="button"
              data-press-row
              className="min-h-12 w-full cursor-pointer px-4 text-left font-bold"
              onClick={() => setAll(true)}
            >
              All {measurements.length} measurements
            </button>
          </li>
        )}
      </Card>
    </section>
  )
}

// --- B: the photo is the page. What is tapped below it is what it shows ---

function PhotoFirst() {
  const desktop = useDesktop()
  const plan = usePlanState()
  const { measurements } = useStore()
  const workout =
    plan === 'plan' ? (
      <Card
        as="section"
        aria-label="Your plan"
        data-routine-colour={2}
        className="flex flex-col gap-3 border-2 border-routine-line p-4"
      >
        <h2 className="text-lg font-bold">Your plan</h2>
        <Status />
        <StartButton />
        <PlanInside />
      </Card>
    ) : (
      <NoPlan state={plan} />
    )
  return (
    <Screen
      title="Pancake"
      back={paths.home()}
      above={
        <>
          <Messages />
          <SuggestionCard />
        </>
      }
      aside={
        desktop && (
          <div className="flex flex-col gap-4">
            {workout}
            <Foot />
          </div>
        )
      }
    >
      {measurements.length ? <Hero /> : <MeasureIntro />}
      {!desktop && workout}
      {!desktop && <Foot />}
    </Screen>
  )
}
function PlanInside() {
  const { trouble } = useStore()
  return (
    <div className="-mx-4 -mb-4 border-t border-edge">
      <Disclosure
        summary="Stretches, rhythm and changes"
        defaultOpen={Object.keys(trouble).length > 0}
      >
        <Stretches />
        <div className="border-t border-edge">
          <RhythmRow />
          <div className="px-4 pb-2">
            <Recovered />
          </div>
          <PlanActions />
        </div>
      </Disclosure>
    </div>
  )
}
function Hero() {
  const { measurements } = useStore()
  const navigate = useNavigate()
  const [chosen, setChosen] = useState<string>()
  const shown = measurements.find(({ id }) => id === chosen) ?? measurements[0]!
  const strip = useRef<HTMLUListElement>(null)
  useEffect(() => {
    // Not `scrollIntoView`, which moves the page too.
    const box = strip.current
    const item = box?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!box || !item) return
    const [outer, inner] = [box.getBoundingClientRect(), item.getBoundingClientRect()]
    box.scrollLeft += inner.left + inner.width / 2 - outer.left - outer.width / 2
  }, [shown.id])
  return (
    <section aria-label="Measurements" className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-hold-wide">
        <Picture measurement={shown} className="min-h-48" />
        <IconButton
          name={`Open the measurement of ${date(shown)}`}
          Icon={Maximize2}
          className="absolute top-2 right-2"
          onClick={() => void navigate(measurementPath(shown.id))}
        />
      </div>
      <div className="flex items-center gap-4">
        <p className="text-6xl font-bold tabular-nums">
          {shown.angle === undefined ? '–' : degrees(shown.angle)}
        </p>
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-muted">{date(shown)}</p>
          <Compared measurement={shown} />
        </div>
      </div>
      <TouchRow measurement={shown} />
      {measurements.length > 1 && (
        <ul
          ref={strip}
          aria-label="All measurements"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1"
        >
          {measurements.toReversed().map((m) => (
            <li key={m.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={m.id === shown.id}
                onClick={() => setChosen(m.id)}
                className="flex w-20 cursor-pointer flex-col items-center overflow-hidden rounded-hold-wide border-4 border-transparent bg-card text-sm aria-pressed:border-accent"
              >
                <span className="flex h-14 w-full items-center overflow-hidden">
                  <Picture measurement={m} hidden small className="h-14" />
                </span>
                <b>{m.angle === undefined ? m.touch.at(-1) : degrees(m.angle)}</b>
                <span className="text-muted">{shortDate(m)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <MeasureButton className="flex-1" />
        <CompareButton className="flex-1" />
      </div>
      {measurements.length > 1 && (
        <AngleOverTime small measurements={measurements} selected={shown.id} onSelect={setChosen} />
      )}
    </section>
  )
}

// --- C: two parts, one at a time. Measuring is a drawing and a diary ---

const partWords = { train: 'Training', measure: 'Measuring' } as const
type Part = keyof typeof partWords
let lastPart: Part | undefined
function TwoParts() {
  const plan = usePlanState()
  const store = useStore()
  const { saved } = useMaking()
  const [part, setPart] = useState<Part>(
    () => lastPart ?? (plan === 'plan' || !store.measurements.length ? 'train' : 'measure'),
  )
  const waiting = suggestionFor(store, saved)
  return (
    <Screen title="Pancake" back={paths.home()}>
      <Messages />
      <div role="group" aria-label="Part" className="flex gap-1 rounded-hold-wide bg-fill p-1">
        {(Object.keys(partWords) as Part[]).map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={part === each}
            onClick={() => {
              lastPart = each
              setPart(each)
            }}
            className="min-h-11 flex-1 cursor-pointer rounded-hold-wide font-bold aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            {partWords[each]}
            {each === 'train' && waiting && part !== 'train' && ' · 1 suggestion'}
          </button>
        ))}
      </div>
      {part === 'train' ? (
        <>
          <SuggestionCard />
          {plan === 'plan' ? (
            <div data-routine-colour={2} className="flex flex-col gap-3">
              <Card className="flex flex-col gap-3 border-2 border-routine-line p-4">
                <Status large />
                <StartButton />
                <Recovered />
              </Card>
              <Card className="overflow-hidden">
                <Stretches />
              </Card>
              <Card>
                <RhythmRow />
              </Card>
              <PlanActions />
            </div>
          ) : (
            <NoPlan state={plan} />
          )}
          <Foot />
        </>
      ) : (
        <Diary />
      )}
    </Screen>
  )
}
function Diary() {
  const { measurements } = useStore()
  const navigate = useNavigate()
  const latest = measurements[0]
  if (!latest) return <MeasureIntro />
  const angles = measurements.filter(({ angle }) => angle !== undefined)
  const [newest, oldest] = [angles[0], angles.at(-1)]
  return (
    <section aria-label="Measurements" className="flex flex-col gap-4">
      {newest && (
        <Card className="flex flex-col gap-2 p-4">
          <Fan measurements={measurements} className="mx-auto max-w-md" />
          {newest !== oldest && (
            <p className="text-center">
              <b>{degrees(oldest!.angle! - newest.angle!)} deeper</b> in{' '}
              {weeksBetween(newest, oldest!)}
            </p>
          )}
        </Card>
      )}
      <div className="flex gap-2">
        <MeasureButton className="flex-1" />
        <CompareButton className="flex-1" />
      </div>
      <ul aria-label="Measurements" className="flex flex-col gap-4 lg:grid lg:grid-cols-2">
        {measurements.map((m) => (
          <Card as="li" key={m.id} className="flex flex-col">
            <button
              type="button"
              onClick={() => void navigate(measurementPath(m.id))}
              className="flex w-full flex-1 cursor-pointer flex-col overflow-hidden rounded-[inherit] text-left"
              aria-label={`Measurement of ${date(m)}`}
            >
              {(m.photo ?? m.points) && <Picture measurement={m} hidden />}
              <span className="flex w-full items-center gap-3 p-3">
                <span className="text-3xl font-bold tabular-nums">
                  {m.angle === undefined ? '–' : degrees(m.angle)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block">{date(m)}</span>
                  {m.touch.length > 0 && <span className="block">{m.touch.join(', ')}</span>}
                  {m.note && <span className="block text-sm text-muted">{m.note}</span>}
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0" />
              </span>
            </button>
          </Card>
        ))}
      </ul>
    </section>
  )
}
