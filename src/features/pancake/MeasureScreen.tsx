import { Check, Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import {
  addMeasurement,
  measuresSomething,
  touchPoints,
  updateMeasurement,
  useMeasurement,
  type PancakeMeasurement,
  type TouchPoint,
} from '../../data/measurements.ts'
import { toDateTimeField } from '../../domain-ui/describeSession.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Screen, Subheading } from '../../domain-ui/Screen.tsx'
import { Alert } from '../../ui/Alert.tsx'
import { Button, IconButton } from '../../ui/Button.tsx'
import { capitalize } from '../../ui/capitalize.ts'
import { Card } from '../../ui/Card.tsx'
import { TextArea } from '../../ui/TextArea.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { useBusy } from '../../ui/useBusy.ts'
import { useSave } from '../../ui/useSave.ts'
import { highest, lowest, parseAngle, withMinus } from './angleText.ts'
import { savedState } from './savedState.ts'

/** Adding a measurement and correcting one: the same screen. */
export function MeasureScreen() {
  const { id } = useParams()
  return id === undefined ? <MeasureForm /> : <Correct id={id} />
}

function Correct({ id }: { id: string }) {
  const measurement = useMeasurement(id)
  if (measurement === undefined) return null
  if (measurement === null) return <Navigate to={paths.pancake()} replace />
  return <MeasureForm key={id} given={measurement} />
}

/** What an empty angle starts at with minus or plus: sitting upright. */
const upright = 90

function MeasureForm({ given }: { given?: PancakeMeasurement }) {
  useBusy()
  const navigate = useNavigate()
  const { error, save } = useSave()
  const [openedAt] = useState(() => Date.now())
  const [angleText, setAngleText] = useState(() => withMinus(String(given?.angle ?? '')))
  const [ticked, setTicked] = useState(given?.touchPoints ?? [])
  const [initialWhen] = useState(() => toDateTimeField(given?.measuredAt ?? openedAt))
  const [when, setWhen] = useState(initialWhen)
  const [note, setNote] = useState(given?.note ?? '')
  const [problem, setProblem] = useState<string>()

  const step = (by: number) => {
    const angle = parseAngle(angleText)
    const next = Number.isFinite(angle) ? Math.min(highest, Math.max(lowest, angle! + by)) : upright
    setAngleText(withMinus(String(next)))
  }
  const tick = (point: TouchPoint, on: boolean) =>
    setTicked(touchPoints.filter((each) => (each === point ? on : ticked.includes(each))))

  const store = async () => {
    const angle = parseAngle(angleText)
    // The field has no seconds: a date that was left as it was keeps them.
    const measuredAt =
      when === initialWhen ? (given?.measuredAt ?? openedAt) : new Date(when).getTime()
    const wrong = Number.isNaN(angle)
      ? 'Type the angle in whole degrees, from −45° to 150°.'
      : !measuresSomething({ ...(angle !== undefined && { angle }), touchPoints: ticked })
        ? 'Add an angle, or tick what touches the floor.'
        : // Also a year that is only partly typed, such as 0202.
          !(new Date(measuredAt).getFullYear() >= 1970)
          ? 'Fill in when this was.'
          : measuredAt > Date.now()
            ? 'The date cannot be in the future.'
            : undefined
    setProblem(wrong)
    if (wrong) return
    const fields = {
      measuredAt,
      ...(angle !== undefined && { angle }),
      touchPoints: ticked,
      ...(given?.points && { points: given.points }),
      ...(given?.feet && { feet: given.feet }),
      note: note.trim(),
    }
    await save(async () => {
      let id = given?.id
      if (id === undefined) id = (await addMeasurement(fields)).id
      else await updateMeasurement(id, fields)
      await navigate(paths.measurement(id), { replace: true, state: savedState })
    })
  }

  return (
    <Screen
      title={given ? 'Edit measurement' : 'Measure'}
      back={given ? paths.measurement(given.id) : paths.pancake()}
    >
      {!given && <p>Loosen up lightly first, and keep your legs as wide as the last time.</p>}
      <Card className="flex flex-wrap items-center justify-between gap-2 p-4">
        <span>
          <b>Angle</b>
          <span className="block text-sm text-muted">90° is upright, 0° is flat</span>
        </span>
        <div className="flex items-center gap-1">
          <IconButton name="Decrease angle" Icon={Minus} onClick={() => step(-1)} />
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label="Angle in degrees"
            placeholder="–"
            value={angleText}
            onChange={(event) => setAngleText(withMinus(event.target.value))}
            className="min-h-12 w-20 rounded-hold-wide border border-edge bg-card text-center text-3xl font-bold text-text tabular-nums"
          />
          <IconButton name="Increase angle" Icon={Plus} onClick={() => step(1)} />
        </div>
      </Card>

      <Subheading className="text-lg font-bold">What touches the floor?</Subheading>
      <p className="-mt-2">It counts when you can hold it there for about 5 seconds.</p>
      <div role="group" aria-label="What touches the floor" className="flex flex-wrap gap-2">
        {touchPoints.map((each) => (
          <label
            key={each}
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-hold-wide border-2 border-edge px-3 font-bold has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="checkbox"
              checked={ticked.includes(each)}
              onChange={(event) => tick(each, event.target.checked)}
              className="size-5 accent-accent"
            />
            {capitalize(each)}
          </label>
        ))}
      </div>

      <TextField
        label="When"
        type="datetime-local"
        value={when}
        max={toDateTimeField(openedAt)}
        onChange={(event) => setWhen(event.target.value)}
      />
      <TextArea
        label="Note, for anything unusual"
        rows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {problem && <Alert>{problem}</Alert>}
      {error && <Alert>{error}</Alert>}
      <Button name="Save" Icon={Check} variant="primary" shape="wide" onClick={() => void store()}>
        Save
      </Button>
    </Screen>
  )
}
