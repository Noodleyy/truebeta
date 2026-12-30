import { Plus } from 'lucide-react'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'

/** Stays in view at the bottom of the screen, above the tabs. */
export function AddBar({ error, onAdd }: { error: string | undefined; onAdd: () => void }) {
  return (
    <div className="sticky bottom-(--tab-bar-height) z-10 mt-auto flex flex-col gap-2 bg-surface py-2 lg:bottom-0">
      {error && <Alert>{error}</Alert>}
      <Button
        name="Add to my routines"
        Icon={Plus}
        variant="routine"
        className="w-full px-4"
        onClick={onAdd}
      >
        Add to my routines
      </Button>
    </div>
  )
}
