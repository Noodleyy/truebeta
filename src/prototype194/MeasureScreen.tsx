// PROTOTYPE for ticket 194, throwaway.
// How does the athlete draw the Pancake angle on a photo? Four variants, `?variant=`, on /pancake/measure.
import { Camera, Check, ImagePlus, Images, Minus, Plus, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Screen } from '../domain-ui/Screen.tsx'
import { Alert } from '../ui/Alert.tsx'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { RadioPills } from '../ui/RadioPills.tsx'
import {
  floorSlant,
  guessFacing,
  pancakeAngle,
  turnTo,
  type Facing,
  type PointName,
  type Points,
} from './geometry.ts'
import { floors, setOptions, useOptions, variants } from './options.ts'
import { cameBack, log, waitFor } from './phoneTest.ts'
import { drawings, drawPhoto, readPhoto, type Photo } from './photo.ts'
import { StageA, StageB, StageC, StageD, StillPhoto } from './Stage.tsx'

export function MeasureScreen() {
  const [photo, setPhoto] = useState<Photo>()
  const [round, setRound] = useState(0)
  const { variant } = useOptions()
  return (
    <Screen title="Measurement" back="/">
      {photo ? (
        <Measure
          // Each way starts from nothing, so that a second reading does not lean on the first.
          key={`${photo.urls[1600]} ${variant} ${round}`}
          photo={photo}
          onAgain={() => setRound(round + 1)}
          onOther={() => setPhoto(undefined)}
        />
      ) : (
        <PickPhoto onPhoto={setPhoto} />
      )}
    </Screen>
  )
}

function PickPhoto({ onPhoto }: { onPhoto: (photo: Photo) => void }) {
  'use no memo'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const take = useRef<HTMLInputElement>(null)
  const choose = useRef<HTMLInputElement>(null)
  const touch = matchMedia('(pointer: coarse)').matches
  useEffect(() => {
    const inputs = [take.current, choose.current]
    const cancelled = () => {
      cameBack()
      log('Went back without a photo')
    }
    inputs.forEach((each) => each?.addEventListener('cancel', cancelled))
    return () => inputs.forEach((each) => each?.removeEventListener('cancel', cancelled))
  }, [])
  const open = (route: string, input: HTMLInputElement | null) => {
    waitFor(route)
    log(`${route}: opened`)
    input?.click()
  }
  const picked = (route: string, input: HTMLInputElement) => {
    cameBack()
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
  return (
    <>
      <Card className="flex flex-col gap-3 p-4">
        <Setup />
        <h2 className="text-lg font-bold">A photo from the side</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>Put the phone down level, at the height of your hip, straight to your side.</li>
          <li>Get your hip and shoulder in the picture, and the floor under you.</li>
          <li>Use the same spot and the same distance every time.</li>
          <li>
            Alone? Use the self-timer of your camera app, hold the pancake, and choose the photo
            here afterwards.
          </li>
        </ul>
      </Card>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap gap-2" aria-busy={busy}>
        <Button
          name="Choose a photo"
          Icon={Images}
          variant="primary"
          className="flex-1 px-4"
          onClick={() => open('Choose', choose.current)}
        >
          Choose a photo
        </Button>
        {touch && (
          <Button
            name="Take a photo"
            Icon={Camera}
            className="flex-1 px-4"
            onClick={() => open('Take', take.current)}
          >
            Take a photo
          </Button>
        )}
      </div>
      <input
        ref={choose}
        type="file"
        accept="image/*"
        aria-label="Photo to choose"
        hidden
        onChange={(event) => picked('Choose', event.currentTarget)}
      />
      <input
        ref={take}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Photo to take"
        hidden
        onChange={(event) => picked('Take', event.currentTarget)}
      />
      <p className="text-muted">
        The photo stays on this device. Place and date are taken out of it.
      </p>
      <div className="flex flex-col items-start gap-1 border-t border-edge pt-3">
        <p className="text-muted">Only in the prototype: a drawing with a known angle</p>
        {drawings.map((each) => (
          <button
            key={each.name}
            type="button"
            className="min-h-11 cursor-pointer text-left font-bold underline"
            onClick={() => void drawPhoto(each).then(onPhoto)}
          >
            {each.name}
          </button>
        ))}
      </div>
    </>
  )
}

/** Where the phone goes: at hip height, straight to the side. */
function Setup() {
  return (
    <svg viewBox="0 0 320 120" aria-hidden className="w-full max-w-md self-center">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={4}>
        <path d="M10 104H310" strokeWidth={3} />
        <path d="M200 88L285 92" strokeWidth={14} className="text-muted" />
        <path d="M200 88L245 52" strokeWidth={14} className="text-accent" />
        <circle cx={262} cy={42} r={9} className="text-accent" />
        <rect x={34} y={74} width={9} height={28} rx={2} />
        <path d="M52 88H176" strokeDasharray="3 9" strokeWidth={3} />
      </g>
    </svg>
  )
}

const hints: Record<keyof typeof variants, (word: PointName) => string> = {
  A: (name) => `Press on ${places[name]}. Keep your finger down and move until the cross is right.`,
  B: (name) => `Drag each handle until its cross is right. Now: ${places[name]}.`,
  C: (name) => `Tap near ${places[name]}, then move the photo until it is under the cross.`,
  D: () =>
    'Drag the line onto your hip. Then turn it by the end grips until it runs to the middle of your shoulder.',
}
const places: Record<PointName, string> = {
  hip: 'the bony bump on the side of your hip',
  shoulder: 'the middle of your shoulder',
  floorLeft: 'the floor, far to the left',
  floorRight: 'the floor, far to the right',
}

function Measure({
  photo,
  onAgain,
  onOther,
}: {
  photo: Photo
  onAgain: () => void
  onOther: () => void
}) {
  'use no memo'
  const { variant, floor, round, size, readings } = useOptions()
  const [points, setPoints] = useState<Points>({})
  const order: PointName[] =
    floor === 'line' ? ['floorLeft', 'floorRight', 'hip', 'shoulder'] : ['hip', 'shoulder']
  const [selected, setSelected] = useState<PointName | undefined>(order[0])
  const [straighten, setStraighten] = useState(0)
  const [chosenFacing, setChosenFacing] = useState<Facing>()
  /** What is in the field while it is typed in. */
  const [text, setText] = useState<string>()
  /** Typed before any point was placed. */
  const [typed, setTyped] = useState<number>()
  const [done, setDone] = useState(false)
  const [start] = useState(() => Date.now())
  useEffect(() => void window.scrollTo(0, 0), [])

  const slant = floorSlant(floor, points, straighten)
  const { hip, shoulder } = points
  const guess = hip && shoulder && guessFacing(hip, shoulder, slant)
  const facing = chosenFacing ?? guess
  const exact = hip && shoulder && facing ? pancakeAngle(hip, shoulder, slant, facing) : typed
  const shown = exact === undefined ? undefined : Math.round(exact / round) * round + 0
  const placed = order.every((name) => points[name])

  const setAngle = (angle: number) => {
    if (hip && shoulder && facing) {
      // Else a typed 95 would be guessed as 85 the other way.
      setChosenFacing(facing)
      setPoints({ ...points, shoulder: turnTo(angle, hip, shoulder, slant, facing) })
    } else setTyped(angle)
  }
  const stage = {
    url: photo.urls[size],
    ratio: photo.ratio,
    pixels: photo.pixels,
    points,
    order,
    selected,
    floor,
    slant,
    facing,
    onSelect: setSelected,
    onPoint: (name: PointName, point: { x: number; y: number }) => {
      setText(undefined)
      setPoints((now) => ({ ...now, [name]: point }))
    },
  }

  if (done && exact !== undefined) {
    const ofPhoto = readings.filter((each) => each.photo === photo.name)
    const angles = ofPhoto.map((each) => each.angle)
    return (
      <>
        <StillPhoto {...stage} />
        <p className="text-center text-6xl font-bold tabular-nums" role="status">
          {shown}°
        </p>
        <Card className="flex flex-col gap-2 p-4">
          <p className="font-bold">Only in the prototype: readings of this photo</p>
          <ol className="flex list-decimal flex-col gap-1 pl-6 tabular-nums">
            {ofPhoto.map((each, index) => (
              <li key={index}>
                <b>{each.angle.toFixed(1)}°</b> in {each.seconds} s, {each.how}
              </li>
            ))}
          </ol>
          {ofPhoto.length > 1 && (
            <p>
              Largest difference: <b>{(Math.max(...angles) - Math.min(...angles)).toFixed(1)}°</b>
            </p>
          )}
          {photo.drawnAt !== undefined && <p>It was drawn at {photo.drawnAt}°.</p>}
        </Card>
        <div className="flex flex-wrap gap-2">
          <Button
            name="Measure it again"
            Icon={RotateCcw}
            variant="primary"
            className="flex-1 px-4"
            onClick={onAgain}
          >
            Measure it again
          </Button>
          <Button name="Another photo" Icon={ImagePlus} className="flex-1 px-4" onClick={onOther}>
            Another photo
          </Button>
        </div>
      </>
    )
  }

  return (
    <>
      <p className="min-h-12">
        {selected
          ? hints[variant](selected)
          : 'Is the line right? Choose a point to place it again.'}
      </p>
      {variant === 'A' && <StageA {...stage} />}
      {variant === 'B' && <StageB {...stage} />}
      {variant === 'D' && <StageD {...stage} />}
      {variant === 'C' && <StageC {...stage} onDeselect={() => setSelected(undefined)} />}
      {variant === 'A' && floor !== 'straighten' && (
        // The choice of ticket 194: the floor is level, unless the athlete adds a line for it.
        <button
          type="button"
          className="min-h-11 cursor-pointer self-start font-bold underline"
          onClick={() => {
            if (floor === 'line') {
              setPoints({ hip, shoulder } as Points)
              setSelected(hip ? 'shoulder' : 'hip')
              setOptions({ floor: 'level' })
            } else {
              setSelected('floorLeft')
              setOptions({ floor: 'line' })
            }
          }}
        >
          {floor === 'line' ? 'Remove the floor line' : 'Floor not level? Add a floor line'}
        </button>
      )}
      {floor === 'straighten' && (
        <label className="flex items-center gap-3">
          <span className="font-bold">Turn</span>
          <input
            type="range"
            min={-10}
            max={10}
            step={0.5}
            value={straighten}
            onChange={(event) => setStraighten(Number(event.target.value))}
            className="min-h-11 min-w-0 flex-1 accent-accent"
          />
          <output className="w-12 text-right tabular-nums">{straighten}°</output>
        </label>
      )}
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold">Angle</span>
          <div
            className="flex items-center gap-1"
            // Leaving the field shows the rounded number again.
            onBlur={() => setText(undefined)}
          >
            <IconButton
              name="Decrease angle"
              Icon={Minus}
              onClick={() => shown !== undefined && setAngle(shown - round)}
            />
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Angle in degrees"
              placeholder="–"
              value={text ?? (shown === undefined ? '' : `${shown}`)}
              onChange={(event) => {
                setText(event.target.value)
                const value = Number(event.target.value.replace('−', '-').replace(',', '.'))
                if (event.target.value.trim() && value >= -45 && value <= 150) setAngle(value)
              }}
              className="min-h-12 w-20 rounded-hold-wide border border-edge bg-card text-center text-3xl font-bold tabular-nums"
            />
            <IconButton
              name="Increase angle"
              Icon={Plus}
              onClick={() => shown !== undefined && setAngle(shown + round)}
            />
          </div>
        </div>
        <p role="status" className="sr-only">
          {shown === undefined ? '' : `${shown} degrees`}
        </p>
        {exact !== undefined && placed && (chosenFacing !== undefined || exact > 65) && (
          <RadioPills
            legend="Which way do your feet point?"
            choices={['Left', 'Right']}
            value={facing === 'left' ? 'Left' : 'Right'}
            onChange={(value) => setChosenFacing(value === 'Left' ? 'left' : 'right')}
          />
        )}
      </Card>
      <Button
        name="Done"
        Icon={Check}
        variant="primary"
        className="px-4"
        aria-disabled={exact === undefined}
        onClick={() => {
          if (exact === undefined) return
          setOptions({
            readings: [
              ...readings,
              {
                photo: photo.name,
                drawnAt: photo.drawnAt,
                how: `${variants[variant]}, floor: ${floors[floor].toLowerCase()}${floor === 'level' ? '' : ` (${slant.toFixed(1)}°)`}, ${size} px${placed ? '' : ', typed'}`,
                angle: exact,
                seconds: Math.round((Date.now() - start) / 1000),
              },
            ],
          })
          setDone(true)
        }}
      >
        Done
      </Button>
      <button
        type="button"
        className="min-h-11 cursor-pointer font-bold underline"
        onClick={onOther}
      >
        Another photo
      </button>
    </>
  )
}
