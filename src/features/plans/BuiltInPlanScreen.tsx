import { clsx } from 'clsx'
import { Pencil, Play, Plus, Route } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { addBuiltInPlan, type CategoryChoice } from '../../data/addPlan.ts'
import { builtInPlans, type BuiltInPlan } from '../../data/builtInPlans.ts'
import { startCycle } from '../../data/cycles.ts'
import { useOfferedPlan, type ExerciseOption, type OfferedPlan } from '../../data/offeredPlans.ts'
import { addedState } from '../../domain-ui/added.ts'
import { describePlanSize } from '../../domain-ui/describePlanSize.ts'
import { fromPlanState, paths } from '../../domain-ui/routes.ts'
import { Screen, Subheading } from '../../domain-ui/Screen.tsx'
import { AddBar } from '../../ui/AddBar.tsx'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { buttonClass } from '../../ui/buttonClass.ts'
import { Card } from '../../ui/Card.tsx'
import { ListRow } from '../../ui/ListRow.tsx'
import { useSave } from '../../ui/useSave.ts'
import { ChooseSheet } from './ChooseSheet.tsx'
import { PlanText } from './PlanText.tsx'
import { rememberScreen } from '../../ui/screenHistory.ts'

/** The page of a Built-in plan, before it is added (paths.builtInPlan()). */
export function BuiltInPlanScreen() {
  const { id } = useParams()
  const builtIn = builtInPlans.find((each) => each.id === id)
  if (!builtIn) return <Navigate to={paths.home()} replace />
  // Keyed, so that nothing chosen for another plan stays.
  return <Page key={builtIn.id} builtIn={builtIn} />
}

/** What was chosen for a category: an Exercise by its key, and the step. */
type Choices = Record<string, { key: string; step: string | undefined }>

function Page({ builtIn }: { builtIn: BuiltInPlan }) {
  const navigate = useNavigate()
  // Set when the advice of a Plan led here.
  const from = useLocation().state as Partial<ReturnType<typeof fromPlanState>> | null
  const current = useOfferedPlan(builtIn, from?.fromPlan)
  // As it was at the tap, so that the page does not change while what it says is being stored.
  const [tapped, setTapped] = useState<OfferedPlan>()
  const [choices, setChoices] = useState<Choices>({})
  const [again, setAgain] = useState(false)
  const [open, setOpen] = useState<string>()
  const { error, save } = useSave()
  // "Add it a second time" goes once tapped, so the focus moves on to the first category.
  const firstRow = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (again) firstRow.current?.focus()
  }, [again])

  const offered = tapped ?? current
  if (!offered) return null
  const { own } = offered
  const choosing = !own || again

  /** The Exercise and step of a category: what was tapped, otherwise what is chosen at first. */
  const chosenFor = (id: string) => {
    const { offered: planned, others, filled } = offered.categories[id]!
    const choice = choices[id] ?? filled
    const option = [...planned, ...others].find((each) => each.key === choice?.key)
    return option ? { option, step: choice!.step } : { option: planned[0]!, step: planned[0]!.step }
  }

  const add = () => {
    // Added already, and this page not gone yet: the second of a double tap.
    if (tapped) return
    void save(async () => {
      setTapped(offered)
      const chosen = Object.fromEntries(
        builtIn.categories.map(({ id }): [string, CategoryChoice] => {
          const { option, step } = chosenFor(id)
          return [id, { exercise: option.exercise, ...(step && { step }) }]
        }),
      )
      const stayed = rememberScreen()
      let plan
      try {
        plan = await addBuiltInPlan(builtIn, chosen, { start: offered.starts })
      } catch (failure) {
        setTapped(undefined)
        throw failure
      }
      // In the place of this page, so that Back does not offer to add it again.
      if (stayed()) await navigate(paths.home(), { replace: true, state: addedState(plan.name) })
    })
  }

  const text = (
    <>
      <p className="text-muted">{describePlanSize(builtIn)}</p>
      <PlanText builtIn={builtIn} />
    </>
  )

  if (!choosing) {
    return (
      <Screen title={builtIn.name} back={paths.home()}>
        <Card className="flex flex-col gap-3 p-4">
          <p className="text-lg font-bold">You already have this plan.</p>
          <p>
            {own.week
              ? `You are in week ${own.week} of ${own.weeks}.`
              : 'Start a new cycle with your own version.'}{' '}
            It keeps your exercises and your changes.
          </p>
          {own.week ? (
            <Link
              to={paths.plan(own.id)}
              className={clsx(buttonClass('primary', 'wide'), 'px-4 text-center')}
            >
              <Route aria-hidden className="size-6" />
              Go to your plan
            </Link>
          ) : (
            <>
              <Button
                name="Start a new cycle"
                Icon={Play}
                variant="primary"
                shape="wide"
                className="px-4"
                onClick={() =>
                  void save(async () => {
                    const stayed = rememberScreen()
                    setTapped(offered)
                    try {
                      await startCycle(own.id)
                    } catch (failure) {
                      setTapped(undefined)
                      throw failure
                    }
                    if (stayed()) await navigate(paths.home(), { replace: true })
                  })
                }
              >
                Start a new cycle
              </Button>
              <Button
                name="Add it a second time"
                Icon={Plus}
                variant="quiet"
                shape="wide"
                className="px-4"
                onClick={() => setAgain(true)}
              >
                Add it a second time
              </Button>
            </>
          )}
          {error && <Alert>{error}</Alert>}
        </Card>
        {text}
      </Screen>
    )
  }

  const openCategory = builtIn.categories.find((each) => each.id === open)
  return (
    <Screen
      title={builtIn.name}
      back={paths.home()}
      wideAside
      // The list is the second column, so that the text is read first on a phone. No box of its own
      // there, or "Add plan" would only stay in view along the list.
      aside={
        <div className="contents lg:in-data-frame:flex lg:in-data-frame:flex-col lg:in-data-frame:gap-4">
          <Subheading className="text-lg font-bold">Your exercises</Subheading>
          <p>
            {offered.filled
              ? 'Filled in with what you do now. You can still change it.'
              : 'These are a good start. Tap one to change it.'}
          </p>
          <Card as="ul" aria-label="Your exercises" className="divide-y divide-edge">
            {builtIn.categories.map((category, at) => {
              const { option, step } = chosenFor(category.id)
              return (
                <li key={category.id}>
                  <ListRow
                    ref={at === 0 ? firstRow : undefined}
                    onClick={() => setOpen(category.id)}
                  >
                    <span className="text-sm text-muted">{category.name}</span>{' '}
                    <span className="flex w-full items-center gap-2">
                      <span className="min-w-0 flex-1 font-bold break-words">
                        {option.name}
                        {step && <span className="font-normal"> · {step}</span>}
                      </span>
                      <Pencil aria-hidden className="size-5 shrink-0" />
                    </span>
                  </ListRow>
                </li>
              )
            })}
          </Card>
          <AddBar name="Add plan" variant="primary" error={error} onAdd={add} />
        </div>
      }
    >
      {text}
      {openCategory && (
        <ChooseSheet
          category={openCategory}
          options={offered.categories[openCategory.id]!}
          chosen={chosenFor(openCategory.id).option}
          step={chosenFor(openCategory.id).step}
          onChoose={(option: ExerciseOption, step) =>
            setChoices({ ...choices, [openCategory.id]: { key: option.key, step } })
          }
          onClose={() => setOpen(undefined)}
        />
      )}
    </Screen>
  )
}
