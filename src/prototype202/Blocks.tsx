// PROTOTYPE for ticket 202, throwaway. The pieces that the three versions of the page share.
import { clsx } from 'clsx'
import {
  Check,
  ChevronRight,
  CalendarClock,
  Pencil,
  Play,
  Replace,
  Route,
  Ruler,
  X,
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useNavigate } from 'react-router'
import { Credit } from '../domain-ui/Credit.tsx'
import { ExplainButton } from '../prototype208/Explain.tsx'
import { ChoosePart } from '../prototype206/ChoosePart.tsx'
import { Safety } from '../prototype206/Finish.tsx'
import {
  optionWith,
  parts,
  swap,
  undo,
  useMaking,
  type PartId,
  type Plan,
} from '../prototype206/plan.ts'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Disclosure } from '../ui/Disclosure.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { RadioRows } from '../ui/RadioRows.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { UndoMessage } from '../ui/UndoMessage.tsx'
import { Picture } from './Picture.tsx'
import {
  accept,
  answered,
  bringBack,
  clearMessage,
  compared,
  date,
  degrees,
  doWorkout,
  keepMine,
  setRhythm,
  statusText,
  suggestionFor,
  touchPoints,
  touchText,
  useStore,
  type Measurement,
  type Trouble,
} from './store.ts'

export const Chart = lazy(() => import('./AngleChart.tsx'))
export const AngleOverTime = (props: Parameters<typeof Chart>[0]) => (
  <Suspense fallback={<Card className={props.small ? 'h-44' : 'h-64'} />}>
    <Chart {...props} />
  </Suspense>
)
const measurePath = '/pancake/measure'
export const measurementPath = (id: string) => `/pancake/measurements/${id}`

export function Messages() {
  const { message } = useStore()
  const { done } = useMaking()
  return (
    <UndoMessage
      message={message?.text ?? done?.message}
      onUndo={() => {
        if (message) message.undo()
        else undo()
        return Promise.resolve()
      }}
    />
  )
}

/** The suggestion after a measurement, or the calm line after a worse one. */
export function SuggestionCard() {
  const store = useStore()
  const { saved } = useMaking()
  const suggestion = suggestionFor(store, saved)
  if (!suggestion) return null
  const { title, changes } = suggestion
  const both = changes.length > 1
  return (
    <Card
      as="section"
      aria-label="Suggestion"
      className="flex flex-col gap-3 border-2 border-accent p-4"
    >
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        <p>{both ? 'These stretches fit better:' : 'This stretch fits better:'}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {changes.map(({ part, from, to }) => (
          <li key={part} className="flex items-center gap-2 border-l-4 border-accent pl-3">
            <span className="min-w-0 flex-1">
              <span className="block text-muted line-through decoration-1">{from}</span>
              <span className="block font-bold">{to}</span>
            </span>
            <ExplainButton name={to.split(',')[0]!} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          name={both ? 'Change both' : 'Change it'}
          Icon={Check}
          variant="primary"
          className="flex-1 px-4"
          onClick={() => accept(suggestion)}
        >
          {both ? 'Change both' : 'Change it'}
        </Button>
        <Button
          name="Keep mine"
          Icon={X}
          className="flex-1 px-4"
          onClick={() => keepMine(suggestion)}
        >
          Keep mine
        </Button>
      </div>
    </Card>
  )
}

export function MakePlanCard() {
  const { started } = useMaking()
  const navigate = useNavigate()
  const word = started ? 'Go on with your plan' : 'Make your plan'
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="text-lg font-bold">
        {started ? 'You have started on your plan' : 'Your own plan'}
      </h2>
      <p>Two questions, and you have a short workout for your pancake.</p>
      <Button
        name={word}
        Icon={Route}
        variant="primary"
        shape="wide"
        onClick={() => void navigate('/pancake/plan')}
      >
        {word}
      </Button>
    </Card>
  )
}
export function ArchivedCard() {
  const navigate = useNavigate()
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="text-lg font-bold">Your plan is archived</h2>
      <p>What you logged and measured is still here.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          name="Bring back"
          Icon={Check}
          variant="primary"
          className="flex-1 px-4"
          onClick={bringBack}
        >
          Bring back
        </Button>
        <Button
          name="Make a new plan"
          Icon={Route}
          className="flex-1 px-4"
          onClick={() => void navigate('/pancake/plan')}
        >
          Make a new plan
        </Button>
      </div>
    </Card>
  )
}

export function Status({ large = false }: { large?: boolean }) {
  const { main, then, welcome } = statusText(useStore())
  if (!main) return null
  return (
    <div>
      <p className={large ? 'text-lg' : ''}>
        <b>{main}</b>
        {then && <> · {then}</>}
      </p>
      {welcome && <p>{welcome}</p>}
    </div>
  )
}
export function StartButton({ className }: { className?: string }) {
  const [stub, setStub] = useState(false)
  return (
    <>
      <Button
        name="Start"
        Icon={Play}
        variant="routine"
        shape="wide"
        className={clsx('min-h-14', className)}
        onClick={() => {
          doWorkout()
          setStub(true)
        }}
      >
        Start
      </Button>
      {stub && (
        <p role="status" className="text-sm text-muted">
          Prototype: this opens the logging screen of now. Here it counts as done today.
        </p>
      )}
    </>
  )
}

function TroubleBlock({
  trouble,
  weight,
  onPick,
}: {
  trouble: Trouble
  weight: boolean
  onPick: () => void
}) {
  if (trouble === 'less')
    return (
      <p className="mt-2 border-l-4 border-edge pl-3">
        You may not be recovered yet. Take one more day of rest.
      </p>
    )
  return (
    <div className="mt-2 flex flex-col gap-2 border-l-4 border-edge pl-3">
      <p>
        <b>Not getting further?</b> That is normal. Pick one:
      </p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        <li>Take more days of rest, and mind your sleep.</li>
        {weight && <li>Try to get just as deep with less weight.</li>}
        <li>Pick another stretch.</li>
      </ul>
      <Button
        name="Pick another stretch"
        Icon={Replace}
        className="self-start px-4"
        onClick={onPick}
      >
        Pick another stretch
      </Button>
    </div>
  )
}

/** The stretches of the plan, each with its explanation and a way to another one. */
export function Stretches() {
  const { saved, extra } = useMaking()
  const { trouble } = useStore()
  const [open, setOpen] = useState<{ part: PartId; before: Plan }>()
  if (!saved) return null
  return (
    <>
      <ul aria-label="Stretches" className="divide-y divide-edge">
        {parts.map(({ id, name }) => {
          const slot = saved[id]
          if (!slot || slot.id === 'none') return null
          const option = optionWith(slot.id)
          const change = () => setOpen({ part: id, before: saved })
          return (
            <li key={id} className="py-3 pr-2 pl-4">
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-muted">{name}</p>
                  <p className="font-bold">
                    {option.name}
                    {slot.step && <span className="font-normal"> · {slot.step}</span>}
                  </p>
                  <p className="text-sm">{option.dose}</p>
                </div>
                <ExplainButton name={option.name.replace('’', "'")} />
                <IconButton
                  name={`Another stretch for ${name}`}
                  Icon={Pencil}
                  variant="quiet"
                  aria-haspopup="dialog"
                  onClick={change}
                />
              </div>
              {trouble[id] && (
                <TroubleBlock trouble={trouble[id]} weight={Boolean(option.kg)} onPick={change} />
              )}
            </li>
          )
        })}
        {extra.map((name) => (
          <li key={name} className="px-4 py-3">
            <p className="text-sm text-muted">Added by you</p>
            <p className="font-bold">{name}</p>
            <p className="text-sm">3 × 20 s</p>
          </li>
        ))}
      </ul>
      {open && (
        <ChoosePart
          part={open.part}
          slot={saved[open.part]}
          onPick={(slot) => {
            clearMessage()
            if (slot.id !== open.before[open.part]?.id) answered(open.part)
            swap(open.part, slot, open.before)
          }}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  )
}

const rhythmWord = (days: number) => (days ? `About once every ${days} days` : 'No rhythm')
export function RhythmRow() {
  const { rhythm } = useStore()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        data-press-row
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[inherit] px-4 py-2 text-left -outline-offset-2"
      >
        <CalendarClock aria-hidden className="size-6 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted">Rhythm</span>
          <span className="font-bold">{rhythmWord(rhythm)}</span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </button>
      {open && (
        <Sheet title="Rhythm" onClose={() => setOpen(false)}>
          <p>
            Recovered and getting deeper each time? Try 4 days, then 3. Still sore, or stuck? Take
            more days.
          </p>
          <RadioRows
            legend="Rhythm"
            value={`${rhythm}`}
            onChange={(key) => setRhythm(Number(key))}
            choices={[3, 4, 5, 6, 7, 0].map((days) => ({
              key: `${days}`,
              label: rhythmWord(days),
            }))}
          />
        </Sheet>
      )}
    </>
  )
}
export const Recovered = () => (
  <p className="text-sm text-muted">
    Recovered means your legs feel normal again. Still sore or stiff? Wait another day.
  </p>
)
export function PlanActions() {
  const navigate = useNavigate()
  const [stub, setStub] = useState(false)
  return (
    <div className="flex flex-col">
      <Button
        name="Edit sets, reps and order"
        Icon={Pencil}
        variant="quiet"
        shape="wide"
        className="justify-start! px-4"
        onClick={() => setStub(true)}
      >
        Edit sets, reps and order
      </Button>
      {stub && (
        <p role="status" className="px-4 text-sm text-muted">
          Prototype: this opens the Routine editor of now.
        </p>
      )}
      <Button
        name="Make your plan again"
        Icon={Route}
        variant="quiet"
        shape="wide"
        className="justify-start! px-4"
        onClick={() => void navigate('/pancake/plan')}
      >
        Make your plan again
      </Button>
    </div>
  )
}

export function Foot() {
  return (
    <>
      <Disclosure summary="Stretching safely">
        <div className="px-4 pb-4">
          <Safety />
        </div>
      </Disclosure>
      <Credit
        credit={{
          text: 'Based on the pancake training by Matt Smith.',
          links: [{ label: 'His pancake page', href: 'https://matthewismith.com/pancake' }],
        }}
      />
    </>
  )
}

export function MeasureButton({
  primary = false,
  className,
}: {
  primary?: boolean
  className?: string
}) {
  const navigate = useNavigate()
  return (
    <Button
      name="Measure"
      Icon={Ruler}
      variant={primary ? 'primary' : 'secondary'}
      shape="wide"
      className={clsx('px-4', className)}
      onClick={() => void navigate(measurePath)}
    >
      Measure
    </Button>
  )
}
export const MeasureIntro = () => (
  <Card className="flex flex-col gap-3 p-4">
    <h2 className="text-lg font-bold">How deep do you get?</h2>
    <p>
      Measure the angle on a photo, or tick what touches the floor. It is always optional, and works
      without a plan too.
    </p>
    <MeasureButton primary />
  </Card>
)

/** What touches the floor: a check mark for each, not by colour alone. */
export const TouchRow = ({ measurement: { touch } }: { measurement: Measurement }) => (
  <ul aria-label="On the floor" className="flex flex-wrap gap-1.5 text-sm">
    {touchPoints.map((each) => {
      const on = touch.includes(each)
      return (
        <li
          key={each}
          className={clsx(
            'flex items-center gap-1 rounded-hold-wide border px-2 py-0.5',
            on ? 'border-accent bg-accent font-bold text-on-accent' : 'border-edge text-muted',
          )}
        >
          {on && <Check aria-hidden className="size-4" strokeWidth={3} />}
          {each}
          <span className="sr-only">{on ? ' touches' : ' does not touch'}</span>
        </li>
      )
    })}
  </ul>
)

/** "9° deeper than last time." The calm line after a worse one comes with it. */
export function Compared({ measurement }: { measurement: Measurement }) {
  const found = compared(measurement)
  if (!found) return null
  return (
    <p>
      <b>{found.text}</b> {found.calm}
    </p>
  )
}

export const MeasurementRow = ({ measurement: m }: { measurement: Measurement }) => (
  <ListLink to={measurementPath(m.id)} row>
    <Picture measurement={m} hidden small className="w-20! shrink-0 rounded-hold-wide" />
    <span className="min-w-0 flex-1">
      <span className="font-bold">{m.angle === undefined ? touchText(m) : degrees(m.angle)}</span>
      {m.angle !== undefined && m.touch.length > 0 && <span> · {m.touch.join(', ')}</span>}
      <span className="block text-sm text-muted">{date(m)}</span>
    </span>
    <ChevronRight aria-hidden className="size-5 shrink-0" />
  </ListLink>
)
