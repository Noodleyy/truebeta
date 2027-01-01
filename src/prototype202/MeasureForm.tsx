// PROTOTYPE for ticket 202, throwaway. Adding a measurement and correcting one: the same screen.
// Placing the points is as chosen in ticket 194.
import { Camera, Check, ImageMinus, ImagePlus, Images, Minus, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { toDateTimeField } from '../domain-ui/describeSession.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import {
  guessFacing,
  pancakeAngle,
  turnTo,
  type Facing,
  type PointName,
  type Points,
} from '../prototype194/geometry.ts'
import { readPhoto, type Photo } from '../prototype194/photo.ts'
import { StageA } from '../prototype194/Stage.tsx'
import { Alert } from '../ui/Alert.tsx'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Disclosure } from '../ui/Disclosure.tsx'
import { RadioPills } from '../ui/RadioPills.tsx'
import { TextArea } from '../ui/TextArea.tsx'
import { measurementPath } from './Blocks.tsx'
import { slantOf } from './Picture.tsx'
import { drawScene } from './scene.ts'
import { saveMeasurement, touchPoints, useStore, type Measurement, type Touch } from './store.ts'

export function MeasureForm() {
  const { id } = useParams()
  const { measurements } = useStore()
  const given = measurements.find((each) => each.id === id)
  if (id && !given) return <Navigate to="/pancake" replace />
  return <Form key={id ?? 'new'} given={given} />
}

const places: Record<PointName, string> = {
  hip: 'the bony bump on the side of your hip',
  shoulder: 'the middle of your shoulder',
  floorLeft: 'the floor, far to the left',
  floorRight: 'the floor, far to the right',
}

function Form({ given }: { given: Measurement | undefined }) {
  'use no memo'
  const navigate = useNavigate()
  const [photo, setPhoto] = useState<Photo | undefined>(given?.photo)
  const [points, setPoints] = useState<Points>(given?.points ?? {})
  const [line, setLine] = useState(Boolean(given?.points?.floorLeft))
  const [selected, setSelected] = useState<PointName | undefined>(given?.points ? undefined : 'hip')
  const [chosenFacing, setChosenFacing] = useState<Facing | undefined>(given?.facing)
  const [typed, setTyped] = useState(given?.angle)
  const [text, setText] = useState<string>()
  const [touch, setTouch] = useState<Touch[]>(given?.touch ?? [])
  const [at, setAt] = useState(() => given?.at ?? Date.now())
  const [latestAllowed] = useState(() => Date.now())
  const [note, setNote] = useState(given?.note ?? '')
  const [tried, setTried] = useState(false)

  const slant = slantOf({ points } as Measurement)
  const { hip, shoulder } = points
  const facing = chosenFacing ?? (hip && shoulder && guessFacing(hip, shoulder, slant))
  const exact = hip && shoulder && facing ? pancakeAngle(hip, shoulder, slant, facing) : typed
  const angle = exact === undefined ? undefined : Math.round(exact) + 0
  const order: PointName[] = line
    ? ['hip', 'shoulder', 'floorLeft', 'floorRight']
    : ['hip', 'shoulder']
  const missing = angle === undefined && touch.length === 0

  const setAngle = (next: number) => {
    if (hip && shoulder && facing) {
      setChosenFacing(facing)
      setPoints({ ...points, shoulder: turnTo(next, hip, shoulder, slant, facing) })
    } else setTyped(next)
  }
  const pick = (next: Photo) => {
    // The old points don't fit another photo; the angle stays until new ones are placed.
    setTyped(angle)
    setPoints({})
    setLine(false)
    setChosenFacing(undefined)
    setSelected('hip')
    setPhoto(next)
  }
  const save = () => {
    if (missing) return setTried(true)
    const id = given?.id ?? `n${Date.now()}`
    const placed = Boolean(hip && shoulder)
    saveMeasurement({
      id,
      at,
      angle,
      touch: touchPoints.filter((each) => touch.includes(each)),
      points: placed ? points : undefined,
      facing: placed ? facing : undefined,
      ratio: placed ? (photo?.ratio ?? given?.ratio) : undefined,
      photo,
      note: note.trim() || undefined,
    })
    void navigate(measurementPath(id), { replace: true, state: { saved: true } })
  }

  return (
    <Screen
      title={given ? 'Edit measurement' : 'Measure'}
      back={given ? measurementPath(given.id) : '/pancake'}
    >
      {!given && <p>Loosen up lightly first, and keep your legs as wide as the last time.</p>}
      <h2 className="text-lg font-bold">The angle, on a photo</h2>
      {photo ? (
        <>
          <p className="min-h-18">
            {selected
              ? `Press on ${places[selected]}. Keep your finger down and move until the cross is right.`
              : 'Is the line right? Drag a point to place it again.'}
          </p>
          <StageA
            url={photo.urls[1600]}
            ratio={photo.ratio}
            pixels={photo.pixels}
            points={points}
            order={order}
            selected={selected}
            floor={line ? 'line' : 'level'}
            slant={slant}
            facing={facing}
            onSelect={setSelected}
            onPoint={(name, point) => {
              setText(undefined)
              setPoints((now) => ({ ...now, [name]: point }))
            }}
          />
          <button
            type="button"
            className="min-h-11 cursor-pointer self-start font-bold underline"
            onClick={() => {
              if (line) {
                setPoints({ ...(hip && { hip }), ...(shoulder && { shoulder }) })
                setSelected(hip ? undefined : 'hip')
              } else setSelected('floorLeft')
              setLine(!line)
            }}
          >
            {line ? 'Remove the floor line' : 'Floor not level? Add a floor line'}
          </button>
        </>
      ) : null}
      <PhotoButtons photo={photo} onPhoto={pick} onRemove={() => setPhoto(undefined)} />
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span>
            <b>Angle</b>
            {!photo && <span className="block text-sm text-muted">Or type it yourself</span>}
          </span>
          <div className="flex items-center gap-1" onBlur={() => setText(undefined)}>
            <IconButton
              name="Decrease angle"
              Icon={Minus}
              onClick={() => angle !== undefined && setAngle(angle - 1)}
            />
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Angle in degrees"
              placeholder="–"
              value={text ?? (angle === undefined ? '' : `${angle}`)}
              onChange={(event) => {
                const value = event.target.value
                setText(value)
                const number = Number(value.replace('−', '-').replace(',', '.'))
                if (!value.trim()) {
                  if (!hip) setTyped(undefined)
                } else if (number >= -45 && number <= 150) setAngle(Math.round(number))
              }}
              className="min-h-12 w-20 rounded-hold-wide border border-edge bg-card text-center text-3xl font-bold tabular-nums"
            />
            <IconButton
              name="Increase angle"
              Icon={Plus}
              onClick={() => angle !== undefined && setAngle(angle + 1)}
            />
          </div>
        </div>
        {hip && shoulder && exact !== undefined && exact > 65 && (
          <RadioPills
            legend="Which way do your feet point?"
            choices={['Left', 'Right']}
            value={facing === 'left' ? 'Left' : 'Right'}
            onChange={(value) => setChosenFacing(value === 'Left' ? 'left' : 'right')}
          />
        )}
      </Card>

      <h2 className="text-lg font-bold">What touches the floor?</h2>
      <p className="-mt-2">It counts when you can hold it there for about 5 seconds.</p>
      <div role="group" aria-label="What touches the floor" className="flex flex-wrap gap-2">
        {touchPoints.map((each) => (
          <label
            key={each}
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-hold-wide border-2 border-edge px-3 font-bold has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="checkbox"
              checked={touch.includes(each)}
              onChange={(event) =>
                setTouch(
                  event.target.checked ? [...touch, each] : touch.filter((other) => other !== each),
                )
              }
              className="size-5 accent-on-accent"
            />
            {each}
          </label>
        ))}
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-muted">When</span>
        <input
          type="datetime-local"
          value={toDateTimeField(at)}
          max={toDateTimeField(latestAllowed)}
          onChange={(event) => {
            const value = new Date(event.target.value).getTime()
            if (value) setAt(Math.min(value, latestAllowed))
          }}
          className="min-h-12 w-full rounded-hold-wide border border-edge bg-card px-3"
        />
      </label>
      <TextArea
        label="Note, for anything unusual"
        rows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {tried && missing && <Alert>Add an angle, or tick what touches the floor.</Alert>}
      <Button
        name="Save"
        Icon={Check}
        variant="primary"
        shape="wide"
        aria-disabled={missing}
        onClick={save}
      >
        Save
      </Button>
    </Screen>
  )
}

function PhotoButtons({
  photo,
  onPhoto,
  onRemove,
}: {
  photo: Photo | undefined
  onPhoto: (photo: Photo) => void
  onRemove: () => void
}) {
  'use no memo'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const take = useRef<HTMLInputElement>(null)
  const choose = useRef<HTMLInputElement>(null)
  const touch = matchMedia('(pointer: coarse)').matches
  const picked = (route: string, input: HTMLInputElement) => {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    readPhoto(file, route)
      .then(onPhoto, () =>
        setError('This photo cannot be opened here. Save it as JPEG first, then choose it again.'),
      )
      .finally(() => setBusy(false))
  }
  const input = (route: string, ref: typeof take) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      {...(route === 'Take' && { capture: 'environment' as const })}
      aria-label={route === 'Take' ? 'Photo to take' : 'Photo to choose'}
      hidden
      onChange={(event) => picked(route, event.currentTarget)}
    />
  )
  const word = photo ? 'Another photo' : 'Choose a photo'
  return (
    <>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap gap-2" aria-busy={busy}>
        <Button
          name={word}
          Icon={photo ? ImagePlus : Images}
          variant={photo ? 'secondary' : 'primary'}
          className="flex-1 px-4"
          onClick={() => choose.current?.click()}
        >
          {word}
        </Button>
        {touch && !photo && (
          <Button
            name="Take a photo"
            Icon={Camera}
            className="flex-1 px-4"
            onClick={() => take.current?.click()}
          >
            Take a photo
          </Button>
        )}
        {photo && (
          <Button name="Remove photo" Icon={ImageMinus} className="flex-1 px-4" onClick={onRemove}>
            Remove photo
          </Button>
        )}
      </div>
      {input('Choose', choose)}
      {input('Take', take)}
      {!photo && (
        <>
          <Disclosure summary="How to take the photo">
            <ul className="flex list-disc flex-col gap-1 px-4 pb-4 pl-9">
              <li>Put the phone down level, at the height of your hip, straight to your side.</li>
              <li>Get your hip and shoulder in the picture, and the floor under you.</li>
              <li>Use the same spot and the same distance every time.</li>
              <li>
                Alone? Use the self-timer of your camera app, and choose the photo afterwards.
              </li>
            </ul>
          </Disclosure>
          <p className="text-sm text-muted">
            The photo stays on this device. Place and date are taken out of it.
          </p>
          <button
            type="button"
            className="min-h-11 cursor-pointer self-start text-sm underline"
            onClick={() =>
              void drawScene({ angle: 22, facing: 'right', down: true, seed: 9 }).then(onPhoto)
            }
          >
            Prototype only: use a drawn photo
          </button>
        </>
      )}
    </>
  )
}
