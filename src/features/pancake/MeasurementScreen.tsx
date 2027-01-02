import { Check, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { deleteMeasurement, useMeasurements } from '../../data/measurements.ts'
import { describeAngle, measuredDay } from '../../domain-ui/describeMeasurement.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Screen } from '../../domain-ui/Screen.tsx'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { buttonClass } from '../../ui/buttonClass.ts'
import { IconLink } from '../../ui/IconLink.tsx'
import { rememberScreen, useBackButton } from '../../ui/screenHistory.ts'
import { useSave } from '../../ui/useSave.ts'
import { AngleDrawing } from './AngleDrawing.tsx'
import { Compared } from './Compared.tsx'
import { deletedState } from './deletedState.ts'
import { savedIn } from './savedState.ts'
import { TouchRow } from './TouchRow.tsx'

export function MeasurementScreen() {
  const { id } = useParams()
  const measurements = useMeasurements()
  const navigate = useNavigate()
  const saved = savedIn(useLocation().state)
  const done = useBackButton(paths.pancake())
  const { error, save } = useSave()
  // Deleted here: the screen is on its way to the Pancake page, which says so.
  const [deleting, setDeleting] = useState(false)
  if (!measurements || deleting) return null
  const measurement = measurements.find((each) => each.id === id)
  if (!measurement) return <Navigate to={paths.pancake()} replace />

  const remove = () =>
    save(async () => {
      const stayed = rememberScreen()
      setDeleting(true)
      try {
        const deleted = await deleteMeasurement(measurement.id)
        if (stayed())
          await navigate(paths.pancake(), { replace: true, state: deletedState(deleted) })
      } catch (failure) {
        setDeleting(false)
        throw failure
      }
    })

  return (
    <Screen
      title={measuredDay(measurement)}
      back={paths.pancake()}
      action={
        <IconLink
          to={paths.editMeasurement(measurement.id)}
          name="Edit measurement"
          Icon={Pencil}
        />
      }
    >
      {saved && (
        <p role="status" className="flex items-center gap-2 font-bold">
          <Check aria-hidden className="size-6" /> Saved
        </p>
      )}
      {measurement.angle !== undefined && (
        <AngleDrawing angle={measurement.angle} className="mx-auto h-48 w-full" />
      )}
      <div className="flex items-center gap-4">
        {measurement.angle !== undefined && (
          <p className="text-6xl font-bold tabular-nums">{describeAngle(measurement.angle)}</p>
        )}
        <div className="min-w-0 flex-1">
          <Compared measurement={measurement} measurements={measurements} />
        </div>
      </div>
      <TouchRow ticked={measurement.touchPoints} />
      {measurement.note && <p className="break-words whitespace-pre-wrap">{measurement.note}</p>}
      {saved && (
        <Link to={paths.pancake()} onClick={done} className={buttonClass('primary', 'wide')}>
          <Check aria-hidden className="size-6" />
          Done
        </Link>
      )}
      {error && <Alert>{error}</Alert>}
      <Button
        name="Delete measurement"
        Icon={Trash2}
        variant="quiet"
        shape="wide"
        className="text-danger!"
        onClick={() => void remove()}
      >
        Delete measurement
      </Button>
    </Screen>
  )
}
