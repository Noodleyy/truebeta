// PROTOTYPE for ticket 202, throwaway. One measurement, also right after saving it; and two beside each other.
import { Check, Images, ImageMinus, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { Screen } from '../domain-ui/Screen.tsx'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { FilterChoices } from '../ui/FilterChoices.tsx'
import { SelectField } from '../ui/SelectField.tsx'
import { Switch } from '../ui/Switch.tsx'
import { Compared, Messages, SuggestionCard, TouchRow } from './Blocks.tsx'
import { Over, Picture } from './Picture.tsx'
import {
  date,
  degrees,
  deleteMeasurement,
  deletePhoto,
  touchText,
  useStore,
  weeksBetween,
  type Measurement,
} from './store.ts'

const hasPicture = ({ photo, points }: Measurement) => Boolean(photo ?? points)

export function MeasurementScreen() {
  const { id } = useParams()
  const { measurements } = useStore()
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { saved?: boolean } | null }
  const [lines, setLines] = useState(true)
  const shown = measurements.find((each) => each.id === id)
  if (!shown) return <Navigate to="/pancake" replace />
  const others = measurements.filter((each) => each.id !== id && hasPicture(each))
  const first = others.at(-1)
  return (
    <Screen
      title={date(shown)}
      back="/pancake"
      action={
        <IconButton
          name="Edit measurement"
          Icon={Pencil}
          variant="quiet"
          onClick={() => void navigate(`/pancake/measure/${shown.id}`)}
        />
      }
    >
      <Messages />
      {state?.saved && (
        <p role="status" className="flex items-center gap-2 font-bold">
          <Check aria-hidden className="size-6" /> Saved
        </p>
      )}
      {state?.saved && <SuggestionCard />}
      {(hasPicture(shown) || shown.angle !== undefined) && (
        <Picture measurement={shown} lines={lines} className="rounded-hold-wide" />
      )}
      <div className="flex items-center gap-4">
        {shown.angle !== undefined && (
          <p className="text-6xl font-bold tabular-nums">{degrees(shown.angle)}</p>
        )}
        <div className="min-w-0 flex-1">
          <Compared measurement={shown} />
        </div>
      </div>
      <TouchRow measurement={shown} />
      {shown.note && <p>{shown.note}</p>}
      {shown.photo && (
        <Card>
          <Switch label="Show the lines" checked={lines} onChange={setLines} />
        </Card>
      )}
      {state?.saved && (
        <Button
          name="Done"
          Icon={Check}
          variant="primary"
          shape="wide"
          onClick={() => void navigate('/pancake', { replace: true })}
        >
          Done
        </Button>
      )}
      {hasPicture(shown) && first && (
        <Button
          name="Compare with another"
          Icon={Images}
          shape="wide"
          onClick={() => void navigate(`/pancake/compare?now=${shown.id}`)}
        >
          Compare with another
        </Button>
      )}
      <div className="flex flex-col">
        {shown.photo && (
          <Button
            name="Delete only the photo"
            Icon={ImageMinus}
            variant="quiet"
            shape="wide"
            onClick={() => deletePhoto(shown)}
          >
            Delete only the photo
          </Button>
        )}
        <Button
          name="Delete measurement"
          Icon={Trash2}
          variant="quiet"
          shape="wide"
          className="text-danger!"
          onClick={() => {
            deleteMeasurement(shown)
            void navigate('/pancake', { replace: true })
          }}
        >
          Delete measurement
        </Button>
      </div>
    </Screen>
  )
}

const ways = ['Both', 'Fade', 'Slide'] as const
type Way = (typeof ways)[number]

export function CompareScreen() {
  const { measurements } = useStore()
  const [asked] = useSearchParams()
  const fits = measurements.filter(hasPicture)
  const withPhoto = fits.filter(({ photo }) => photo)
  const now = asked.get('now')
  const [newId, setNewId] = useState(now ?? (withPhoto[0] ?? fits[0])?.id)
  const [oldId, setOldId] = useState(
    () =>
      (withPhoto.findLast(({ id }) => id !== newId) ?? fits.findLast(({ id }) => id !== newId))?.id,
  )
  const [way, setWay] = useState<Way>('Both')
  const [lines, setLines] = useState(true)
  const [amount, setAmount] = useState(50)
  const a = fits.find(({ id }) => id === oldId)
  const b = fits.find(({ id }) => id === newId)
  if (!a || !b) return <Navigate to="/pancake" replace />
  // Whatever was picked where: the older one is "then".
  const [older, newer] = a.at <= b.at ? [a, b] : [b, a]
  const placed = Boolean(older.points && newer.points)
  const names = fits.map((m) => ({
    value: m.id,
    label: `${date(m)}${m.angle === undefined ? '' : ` · ${degrees(m.angle)}`}${m.photo ? '' : ' (no photo)'}`,
  }))
  const both = older.angle !== undefined && newer.angle !== undefined
  const difference = both ? older.angle! - newer.angle! : 0
  return (
    <Screen title="Compare" back="/pancake">
      <div className="grid grid-cols-2 gap-2">
        <b>Then</b>
        <b>Now</b>
        <SelectField
          label="Then"
          value={older.id}
          onChange={(event) => {
            setOldId(event.target.value)
            setNewId(newer.id)
          }}
        >
          {names
            .filter(({ value }) => value !== newer.id)
            .map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
        </SelectField>
        <SelectField
          label="Now"
          value={newer.id}
          onChange={(event) => {
            setNewId(event.target.value)
            setOldId(older.id)
          }}
        >
          {names
            .filter(({ value }) => value !== older.id)
            .map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
        </SelectField>
      </div>
      {placed && (
        <FilterChoices
          legend="How to compare"
          choices={ways}
          value={way}
          onChange={(next) => setWay(next as Way)}
        />
      )}
      {way === 'Both' || !placed ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {[older, newer].map((m) => (
            <figure key={m.id} className="flex flex-col gap-1">
              <Picture measurement={m} lines={lines} className="rounded-hold-wide" />
              <figcaption className="flex flex-wrap items-baseline gap-x-2">
                {m.angle !== undefined && (
                  <b className="text-2xl tabular-nums">{degrees(m.angle)}</b>
                )}
                <span>{date(m)}</span>
                {m.touch.length > 0 && <span className="text-muted">{touchText(m)}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <>
          <Over
            older={older}
            newer={newer}
            lines={lines}
            how={way === 'Fade' ? 'fade' : 'wipe'}
            amount={amount}
          />
          <label className="flex items-center gap-3">
            <span>{way === 'Fade' ? 'Then' : 'Now'}</span>
            <input
              type="range"
              aria-label={`How much of ${date(newer)} is shown`}
              min={0}
              max={100}
              // The newer one comes in from the right, so its edge goes with the finger.
              value={way === 'Fade' ? amount : 100 - amount}
              onChange={(event) =>
                setAmount(
                  way === 'Fade' ? Number(event.target.value) : 100 - Number(event.target.value),
                )
              }
              className="min-h-11 min-w-0 flex-1 accent-accent"
            />
            <span>{way === 'Fade' ? 'Now' : 'Then'}</span>
          </label>
        </>
      )}
      {both && (
        <p className="text-center text-lg">
          <b>
            {Math.abs(difference) <= 5
              ? 'About the same'
              : difference > 0
                ? `${difference}° deeper`
                : 'Less deep'}
          </b>{' '}
          in {weeksBetween(older, newer)}
        </p>
      )}
      <Card>
        <Switch label="Show the lines" checked={lines} onChange={setLines} />
      </Card>
    </Screen>
  )
}
