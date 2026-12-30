/* eslint-disable */
// PROTOTYPE for ticket 93, throwaway. Three ways to share a Routine.
import { Check, Copy, Save, Share2 } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useExercises, type Exercise } from '../data/exercises.ts'
import { formatDay } from '../data/formatDay.ts'
import { useRoutine, type Routine } from '../data/routines.ts'
import { RoutineBadge } from '../domain-ui/RoutineBadge.tsx'
import { Screen } from '../domain-ui/Screen.tsx'
import { Alert } from '../ui/Alert.tsx'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { DAY, LIMIT, makeLink } from './link.ts'
import { PlanLines } from './Plan.tsx'

const canShare = () => typeof navigator.share === 'function'
type Days = 1 | 7 | 30

function useLink(routine: Routine, exercises: Exercise[], days: Days) {
  const [link, setLink] = useState<string>()
  const [expires, setExpires] = useState(() => Date.now() + days * DAY)
  useEffect(() => {
    const until = Date.now() + days * DAY
    let current = true
    void makeLink(routine, exercises, until).then((made) => {
      if (!current) return
      setExpires(until)
      setLink(made)
    })
    return () => {
      current = false
    }
  }, [routine, exercises, days])
  const problem =
    routine.prescriptions.length === 0
      ? 'This routine has no exercises yet. Add one first.'
      : link && link.length > LIMIT
        ? 'This routine is too big for a link. Shorter names or fewer exercises make it fit.'
        : undefined
  return { link, expires, problem }
}

/** Gives what to say about it. */
async function send(name: string, link: string) {
  try {
    await navigator.share({ title: name, text: `${name}, a routine in TrueBeta:`, url: link })
    return 'Shared'
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return ''
    await navigator.clipboard.writeText(link)
    return 'Link copied'
  }
}

function DaysChoice({ days, onChange }: { days: Days; onChange: (days: Days) => void }) {
  const name = useId()
  return (
    <fieldset className="flex gap-2">
      <legend className="mb-1 text-muted">The link works for</legend>
      {([1, 7, 30] as const).map((each) => (
        <label
          key={each}
          className="flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-hold-wide border-2 border-edge font-bold has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name={name}
            checked={days === each}
            onChange={() => onChange(each)}
            className="accent-accent"
          />
          {each === 1 ? '1 day' : `${each} days`}
        </label>
      ))}
    </fieldset>
  )
}

function SendButtons({ name, link }: { name: string; link: string | undefined }) {
  const [said, setSaid] = useState('')
  useEffect(() => setSaid(''), [link])
  const copy = () =>
    link && void navigator.clipboard.writeText(link).then(() => setSaid('Link copied'))
  return (
    <>
      <div className="flex gap-2">
        {canShare() && (
          <Button
            name="Share link"
            Icon={Share2}
            variant="primary"
            className="flex-1 px-4"
            onClick={() => link && void send(name, link).then(setSaid)}
          >
            Share link
          </Button>
        )}
        <Button
          name="Copy link"
          Icon={said === 'Link copied' ? Check : Copy}
          variant={canShare() ? 'secondary' : 'primary'}
          className="flex-1 px-4"
          onClick={copy}
        >
          {said === 'Link copied' ? 'Copied' : 'Copy link'}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  )
}

const whatGoesAlong =
  'Exercises, sets, weights and ladders go along. Your results and notes do not.'

interface ContentProps {
  routine: Routine
  exercises: Exercise[]
  dirty: boolean
  onSave: () => void
}

/** Of variants A, D and E. */
export function ShareContent({ routine, exercises, dirty, onSave }: ContentProps) {
  const [days, setDays] = useState<Days>(7)
  const { link, expires, problem } = useLink(routine, exercises, days)
  return (
    <>
      {dirty ? (
        <>
          <p>You changed this routine. Save it first, so that the link holds what you see.</p>
          <Button
            name="Save and go on"
            Icon={Save}
            variant="primary"
            className="px-4"
            onClick={onSave}
          >
            Save and go on
          </Button>
        </>
      ) : problem ? (
        <p className="font-bold">{problem}</p>
      ) : (
        <>
          <p>{whatGoesAlong}</p>
          <DaysChoice days={days} onChange={setDays} />
          <SendButtons name={routine.name} link={link} />
          <p className="text-sm text-muted">
            Anyone with the link can see the routine, until {formatDay(expires)}. Once added, it
            stays theirs.
          </p>
        </>
      )}
    </>
  )
}

/** Variant A: a sheet over the editor. */
export function ShareSheet({ onClose, ...content }: ContentProps & { onClose: () => void }) {
  return (
    <Sheet title={`Share ${content.routine.name}`} onClose={onClose}>
      <ShareContent {...content} />
    </Sheet>
  )
}

/** Variant B: a page that shows what the receiver gets. */
export function ShareScreen() {
  const routine = useRoutine(useParams().id ?? '')
  const exercises = useExercises()
  const navigate = useNavigate()
  if (routine === null) return void navigate('/')
  if (!routine || !exercises) return null
  return <SharePage routine={routine} exercises={exercises} />
}

function SharePage({ routine, exercises }: { routine: Routine; exercises: Exercise[] }) {
  const [days, setDays] = useState<Days>(7)
  const { link, expires, problem } = useLink(routine, exercises, days)
  return (
    <Screen title="Share routine" back="/" colour={routine.colour}>
      {problem ? (
        <Alert>{problem}</Alert>
      ) : (
        <Card className="flex flex-col gap-4 p-4">
          <DaysChoice days={days} onChange={setDays} />
          <SendButtons name={routine.name} link={link} />
          <p className="text-sm text-muted">
            Anyone with the link can open it until {formatDay(expires)}.
          </p>
        </Card>
      )}
      <h2 className="font-bold">This is what they get</h2>
      <Card className="divide-y divide-edge">
        <div className="flex items-center gap-3 p-4">
          <RoutineBadge icon={routine.icon} colour={routine.colour} />
          <span className="text-lg font-bold break-words">{routine.name}</span>
        </div>
        {routine.prescriptions.map((plan) => {
          const exercise = exercises.find((e) => e.id === plan.exerciseId)
          return (
            exercise && (
              <div key={plan.id} className="flex flex-col px-4 py-2">
                <span className="font-bold break-words">{exercise.name}</span>
                <PlanLines plan={plan} exercise={exercise} />
              </div>
            )
          )
        })}
      </Card>
      <p className="text-muted">Your results and notes stay with you.</p>
    </Screen>
  )
}

/** Variant C: one tap on Home shares at once, for 7 days. What it did shows under the card. */
export function QuickShare({
  routine,
  exercises,
  onSaid,
}: {
  routine: Routine
  exercises: Exercise[]
  onSaid: () => void
}) {
  const { link, problem } = useLink(routine, exercises, 7)
  return (
    <IconButton
      name={`Share ${routine.name}`}
      Icon={Share2}
      variant="quiet"
      onClick={() => {
        onSaid()
        if (problem || !link) return
        void (canShare() ? send(routine.name, link) : navigator.clipboard.writeText(link))
      }}
    />
  )
}

export function QuickShared({
  routine,
  exercises,
  onClose,
}: {
  routine: Routine
  exercises: Exercise[]
  onClose: () => void
}) {
  const [days, setDays] = useState<Days>(7)
  const { link, expires, problem } = useLink(routine, exercises, days)
  const [changing, setChanging] = useState(false)
  return (
    <Card as="li" className="flex flex-col gap-3 p-4">
      {problem ? (
        <p className="font-bold">{problem}</p>
      ) : (
        <>
          <p role="status">
            {canShare() ? 'The link' : 'Link copied. It'} works until {formatDay(expires)}. Your
            results are not in it.
          </p>
          {changing && (
            <>
              <DaysChoice days={days} onChange={setDays} />
              <SendButtons name={routine.name} link={link} />
            </>
          )}
        </>
      )}
      <div className="flex gap-2">
        {!problem && !changing && (
          <Button
            name="Other duration"
            Icon={Copy}
            className="flex-1 px-4"
            onClick={() => setChanging(true)}
          >
            Other duration
          </Button>
        )}
        <Button name="Done" Icon={Check} variant="quiet" className="flex-1 px-4" onClick={onClose}>
          Done
        </Button>
      </div>
    </Card>
  )
}
