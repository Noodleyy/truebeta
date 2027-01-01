import { Plus } from 'lucide-react'
import { Alert } from './Alert.tsx'
import { Button } from './Button.tsx'
import type { ButtonVariant } from './buttonClass.ts'

/** Stays in view at the bottom of the screen, above the tabs. */
export function AddBar({
  name,
  variant,
  error,
  onAdd,
}: {
  name: string
  variant: ButtonVariant
  error: string | undefined
  onAdd: () => void
}) {
  return (
    <div className="sticky bottom-(--tab-bar-height) z-10 mt-auto flex flex-col gap-2 bg-surface py-2 lg:bottom-0">
      {error && <Alert>{error}</Alert>}
      <Button name={name} Icon={Plus} variant={variant} className="w-full px-4" onClick={onAdd}>
        {name}
      </Button>
    </div>
  )
}
