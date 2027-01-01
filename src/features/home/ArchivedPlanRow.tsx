import { ArchiveRestore, Trash2 } from 'lucide-react'
import type { ArchivedPlan } from '../../data/cycleRules.ts'
import { usePutAway } from '../../domain-ui/usePutAway.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { useSave } from '../../ui/useSave.ts'

/** A Plan in the Archived group: one item, and it can be deleted from here only. */
export function ArchivedPlanRow({ plan, routines }: ArchivedPlan) {
  const { restorePlan, removePlan } = usePutAway()
  const { error, save } = useSave()
  return (
    <li className="flex flex-wrap items-center gap-2 pr-2">
      <span className="flex min-w-0 flex-1 flex-col px-4 py-2">
        <span className="break-words">{plan.name}</span>{' '}
        <span className="text-sm text-muted">
          Plan with {routines.length} {routines.length === 1 ? 'routine' : 'routines'}
        </span>
      </span>
      <IconButton
        name={`Delete ${plan.name}`}
        Icon={Trash2}
        variant="quiet"
        onClick={() => void save(() => removePlan(plan.id))}
      />
      <IconButton
        name={`Bring back ${plan.name}`}
        Icon={ArchiveRestore}
        variant="quiet"
        onClick={() => void save(() => restorePlan(plan.id))}
      />
      {error && <Alert>{error}</Alert>}
    </li>
  )
}
