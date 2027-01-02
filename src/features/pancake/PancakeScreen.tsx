import { Ruler } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  removeDeletedPhoto,
  restoreMeasurement,
  useMeasurements,
  type PancakeMeasurement,
} from '../../data/measurements.ts'
import { describeAngle, measuredDay } from '../../domain-ui/describeMeasurement.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Screen, Subheading } from '../../domain-ui/Screen.tsx'
import { buttonClass, type ButtonVariant } from '../../ui/buttonClass.ts'
import { Card } from '../../ui/Card.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { UndoMessage } from '../../ui/UndoMessage.tsx'
import { Compared } from './Compared.tsx'
import { deletedIn } from './deletedState.ts'
import { MeasurementList } from './MeasurementList.tsx'
import { TouchRow } from './TouchRow.tsx'

/** How many the page itself lists. */
const listed = 3

export function PancakeScreen() {
  const measurements = useMeasurements()
  return (
    <Screen title="Pancake" back={paths.home()} above={<DeletedMessage />}>
      {measurements && <HowDeep measurements={measurements} />}
    </Screen>
  )
}

/**
 * That a measurement was just deleted, with Undo. It belongs to this visit of the screen: once that
 * is over, the picture of its photo is really removed.
 */
function DeletedMessage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [deleted, setDeleted] = useState(() => deletedIn(location.state))
  const undoButton = useRef<HTMLButtonElement>(null)
  const here = useRef(false)

  // Taken out of the history, or coming back would offer an Undo without the picture.
  useEffect(() => {
    if (deletedIn(location.state)) void navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  useEffect(() => {
    if (!deleted) return
    here.current = true
    undoButton.current?.focus()
    return () => {
      here.current = false
      // Not at once: in development React leaves and comes back right away.
      queueMicrotask(() => {
        if (!here.current) void removeDeletedPhoto(deleted.id)
      })
    }
  }, [deleted])

  return (
    <UndoMessage
      message={
        deleted &&
        (deleted.photoId === undefined
          ? 'Measurement deleted'
          : 'Measurement deleted. Its photo can still be in your gallery and in older backups.')
      }
      undoRef={undoButton}
      onUndo={async () => {
        if (!deleted) return
        await restoreMeasurement(deleted)
        setDeleted(undefined)
      }}
    />
  )
}

function MeasureLink({ variant }: { variant: ButtonVariant }) {
  return (
    <Link to={paths.newMeasurement()} className={buttonClass(variant, 'wide')}>
      <Ruler aria-hidden className="size-6" />
      Measure
    </Link>
  )
}

function HowDeep({ measurements }: { measurements: PancakeMeasurement[] }) {
  const latest = measurements.at(-1)
  if (!latest) {
    return (
      <Card className="flex flex-col gap-3 p-4">
        <Subheading className="text-lg font-bold">How deep do you get?</Subheading>
        <p>
          Measure the angle on a photo, or tick what touches the floor. It is always optional, and
          works without a plan too.
        </p>
        <MeasureLink variant="primary" />
      </Card>
    )
  }
  return (
    <>
      <Subheading className="text-lg font-bold">How deep you get</Subheading>
      <Card as="section" aria-label="Latest measurement" className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-4">
          {latest.angle !== undefined && (
            <p className="text-5xl font-bold tabular-nums">{describeAngle(latest.angle)}</p>
          )}
          <div className="min-w-0">
            <p className="text-muted">{measuredDay(latest)}</p>
            <Compared measurement={latest} measurements={measurements} />
          </div>
        </div>
        <TouchRow ticked={latest.touchPoints} />
      </Card>
      <MeasureLink variant="secondary" />
      <MeasurementList measurements={measurements.slice(-listed).reverse()} />
      {measurements.length > listed && (
        <Card>
          <ListLink to={paths.measurements()} className="font-bold">
            All {measurements.length} measurements
          </ListLink>
        </Card>
      )}
    </>
  )
}
