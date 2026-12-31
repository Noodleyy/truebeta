/* eslint-disable */
// PROTOTYPE for ticket 136, throwaway. The page of a built-in plan, and three ways to choose its Exercises.
import { clsx } from 'clsx'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Pencil,
  Play,
  Plus,
  Route as RouteIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { useExercises, type Exercise } from '../data/exercises.ts'
import { addedState } from '../domain-ui/added.ts'
import { RoutineBadge } from '../domain-ui/RoutineBadge.tsx'
import { Screen, Subheading } from '../domain-ui/Screen.tsx'
import { Card } from '../ui/Card.tsx'
import { ListRow } from '../ui/ListRow.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { describeCategory, FoldedText, OptionPicker, PlanText, Wide } from './bits.tsx'
import {
  builtIns,
  categories,
  categoryOrder,
  type BuiltIn,
  type Category,
  type Key,
} from './plans.ts'
import {
  addPlan,
  currentChoices,
  firstChoices,
  optionOf,
  startCycle,
  usePlans,
  usePrototype,
  type Choice,
  type Choices,
} from './state.ts'

interface Props {
  built: BuiltIn
  exercises: Exercise[]
  choices: Choices
  onChoose: (category: Category, choice: Choice) => void
  onAdd: () => void
  filledIn: boolean
}

export function BuiltInScreen() {
  const key = useParams().key as Key
  const { variant } = usePrototype()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const exercises = useExercises()
  const mine = usePlans()
  const [choices, setChoices] = useState<Choices>()
  const [again, setAgain] = useState(false)
  useEffect(() => {
    if (from) void currentChoices(from).then(setChoices)
    else setChoices(firstChoices())
  }, [from, key])
  const built = builtIns[key]
  if (!exercises || !mine || !choices) return null
  const own = mine.find((v) => v.plan.key === key)
  if (own && !again) {
    return (
      <Screen title={built.name} back="/">
        <Card className="flex flex-col gap-3 p-4">
          <p className="text-lg font-bold">You already have this plan.</p>
          <p>
            {own.running
              ? `You are in week ${own.week} of ${own.plan.weeks}. It keeps your exercises and your changes.`
              : 'Start a new cycle with your own version. It keeps your exercises and your changes.'}
          </p>
          {own.running ? (
            <Wide
              name="Go to your plan"
              Icon={RouteIcon}
              variant="primary"
              onClick={() => void navigate(`/plan/${own.plan.id}`)}
            />
          ) : (
            <>
              <Wide
                name="Start a new cycle"
                Icon={Play}
                variant="primary"
                onClick={() => {
                  startCycle(own.plan.id)
                  void navigate('/', { replace: true })
                }}
              />
              <Wide
                name="Add it a second time"
                Icon={Plus}
                variant="quiet"
                onClick={() => setAgain(true)}
              />
            </>
          )}
        </Card>
        <PlanText built={built} />
      </Screen>
    )
  }
  const props: Props = {
    built,
    exercises,
    choices,
    filledIn: !!from,
    onChoose: (category, choice) => setChoices({ ...choices, [category]: choice }),
    onAdd: () =>
      void addPlan(key, choices).then((plan) =>
        navigate('/', { replace: true, state: addedState(plan.name) }),
      ),
  }
  if (variant.choose === 'B') return <OneAtATime {...props} />
  if (variant.choose === 'C') return <InTheRoutines {...props} />
  return <OnePage {...props} />
}

function AddBar({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="sticky bottom-(--tab-bar-height) z-10 order-3 -my-2 flex bg-surface py-2 lg:static lg:order-none">
      <Wide
        name="Add plan"
        Icon={Plus}
        variant="primary"
        className="min-h-14 flex-1"
        onClick={onAdd}
      />
    </div>
  )
}
const FilledIn = () => (
  <p className="text-muted">Filled in with what you do now. You can still change it.</p>
)

/** A: the text, then all the choices as a list. Each opens a sheet. */
function OnePage({ built, exercises, choices, onChoose, onAdd, filledIn }: Props) {
  const [open, setOpen] = useState<Category>()
  return (
    <Screen
      title={built.name}
      back="/"
      wideAside
      aside={
        <div className="order-1 lg:order-none">
          <PlanText built={built} />
        </div>
      }
    >
      <p className="text-muted">
        {built.weeks} weeks · {built.routines.length} workouts a week
      </p>
      <div className="order-2 flex flex-col gap-3 lg:order-none">
        <Subheading className="text-lg font-bold">Your exercises</Subheading>
        {filledIn ? <FilledIn /> : <p>These are a good start. Tap one to change it.</p>}
        <Card as="ul" className="divide-y divide-edge">
          {categoryOrder.map((c) => {
            const option = optionOf(c, choices[c], exercises)
            return (
              <li key={c}>
                <ListRow onClick={() => setOpen(c)}>
                  <span className="text-sm text-muted">{categories[c].name}</span>
                  <span className="flex w-full items-center gap-2">
                    <span className="min-w-0 flex-1 font-bold break-words">
                      {option.name}
                      {choices[c].step && <span className="font-normal"> · {choices[c].step}</span>}
                    </span>
                    <Pencil aria-hidden className="size-5 shrink-0" />
                  </span>
                </ListRow>
              </li>
            )
          })}
        </Card>
      </div>
      <AddBar onAdd={onAdd} />
      {open && (
        <Sheet title={categories[open].name} onClose={() => setOpen(undefined)}>
          <p className="text-muted">{categories[open].about}</p>
          <OptionPicker
            category={open}
            choice={choices[open]}
            exercises={exercises}
            onChange={(c) => onChoose(open, c)}
          />
          <Wide
            name="Done"
            Icon={ArrowRight}
            variant="primary"
            onClick={() => setOpen(undefined)}
          />
        </Sheet>
      )}
    </Screen>
  )
}

/** B: first the text alone, then a screen for each category, then what it became. */
function OneAtATime({ built, exercises, choices, onChoose, onAdd, filledIn }: Props) {
  const [at, setAt] = useState(-1)
  const go = (next: number) => {
    setAt(next)
    window.scrollTo(0, 0)
  }
  if (at < 0) {
    return (
      <Screen title={built.name} back="/">
        <p className="text-muted">
          {built.weeks} weeks · {built.routines.length} workouts a week
        </p>
        <PlanText built={built} />
        <div className="sticky bottom-(--tab-bar-height) z-10 -my-2 flex bg-surface py-2 lg:static">
          <Wide
            name="Choose your exercises"
            Icon={ArrowRight}
            variant="primary"
            className="min-h-14 flex-1"
            onClick={() => go(0)}
          />
        </div>
      </Screen>
    )
  }
  const category = categoryOrder[at]
  return (
    <Screen title={category ? categories[category].name : 'Your plan'}>
      <div aria-hidden className="flex justify-center gap-2">
        {categoryOrder.map((c, i) => (
          <span
            key={c}
            className={clsx(
              'size-4 rounded-hold border-2 border-accent',
              i < at && 'bg-accent',
              i === at && 'scale-150 bg-accent',
            )}
          />
        ))}
      </div>
      {category ? (
        <>
          <p className="text-center text-muted">
            {at + 1} of {categoryOrder.length} · {categories[category].about}
          </p>
          {filledIn && at === 0 && <FilledIn />}
          <OptionPicker
            key={category}
            big
            category={category}
            choice={choices[category]}
            exercises={exercises}
            onChange={(c) => onChoose(category, c)}
          />
        </>
      ) : (
        <Card as="ul" className="divide-y divide-edge">
          {categoryOrder.map((c, i) => (
            <li key={c}>
              <ListRow onClick={() => go(i)}>
                <span className="font-bold">{optionOf(c, choices[c], exercises).name}</span>
                <span className="text-muted">
                  {[categories[c].name, choices[c].step].filter(Boolean).join(' · ')}
                </span>
              </ListRow>
            </li>
          ))}
        </Card>
      )}
      <div className="sticky bottom-(--tab-bar-height) z-10 mt-auto -mb-2 flex gap-2 bg-surface py-2 lg:static lg:mt-4">
        <Wide name="Back" Icon={ArrowLeft} className="min-h-14" onClick={() => go(at - 1)} />
        {category ? (
          <Wide
            name="Next"
            Icon={ArrowRight}
            variant="primary"
            className="min-h-14 flex-1"
            onClick={() => go(at + 1)}
          />
        ) : (
          <Wide
            name="Add plan"
            Icon={Plus}
            variant="primary"
            className="min-h-14 flex-1"
            onClick={onAdd}
          />
        )}
      </div>
    </Screen>
  )
}

/** C: the workouts as they will be. An Exercise unfolds in its place, and changes everywhere. */
function InTheRoutines({ built, exercises, choices, onChoose, onAdd, filledIn }: Props) {
  const [open, setOpen] = useState<string>()
  return (
    <Screen title={built.name} back="/">
      <p className="text-lg">{built.intro}</p>
      <FoldedText built={built} summary="How this plan works" />
      {filledIn ? (
        <FilledIn />
      ) : (
        <p>These are your workouts in week 1. Tap an exercise to pick another one or a step.</p>
      )}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
        {built.routines.map((r) => (
          <Card
            as="section"
            key={r.name}
            data-routine-colour={r.kind === 'skill' ? 3 : 2}
            className="pb-2"
          >
            <header className="flex items-center gap-3 p-4 pb-2">
              <RoutineBadge
                icon={r.kind === 'skill' ? 'power' : 'strength'}
                colour={r.kind === 'skill' ? 3 : 2}
              />
              <h2 className="text-lg font-bold">{r.name}</h2>
            </header>
            <ul className="divide-y divide-edge">
              {r.items.map(([c, sets]) => {
                const id = `${r.name}-${c}`
                const expanded = open === id
                return (
                  <li key={c}>
                    <ListRow
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? undefined : id)}
                    >
                      <span className="flex w-full items-center gap-2">
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-bold break-words">
                            {optionOf(c, choices[c], exercises).name}
                          </span>
                          <span className="text-muted">
                            {describeCategory(c, sets[0]!, choices[c].step)}
                          </span>
                        </span>
                        <ChevronDown
                          aria-hidden
                          className={clsx('size-5 shrink-0', expanded && 'rotate-180')}
                        />
                      </span>
                    </ListRow>
                    {expanded && (
                      <div className="flex flex-col gap-3 px-3 pb-4">
                        <p className="px-1 text-sm text-muted">
                          {categories[c].name}. Changes in every workout that has it.
                        </p>
                        <OptionPicker
                          category={c}
                          choice={choices[c]}
                          exercises={exercises}
                          onChange={(choice) => onChoose(c, choice)}
                        />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>
        ))}
      </div>
      <AddBar onAdd={onAdd} />
    </Screen>
  )
}
