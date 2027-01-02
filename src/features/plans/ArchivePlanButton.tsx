import { Archive } from 'lucide-react'
import { useNavigate } from 'react-router'
import { archivePlan } from '../../data/planArchive.ts'
import { paths } from '../../domain-ui/routes.ts'
import { putAwayState } from '../../domain-ui/usePutAway.ts'
import { Button } from '../../ui/Button.tsx'
import { rememberScreen } from '../../ui/screenHistory.ts'

/** In the header of the page of a Plan. Home then says so, with Undo. */
export function ArchivePlanButton({
  planId,
  save,
  onArchiving,
}: {
  planId: string
  save: (write: () => Promise<void>) => Promise<boolean>
  /** Called before the Plan is archived, which its page would otherwise answer by leaving. */
  onArchiving: (archiving: boolean) => void
}) {
  const navigate = useNavigate()
  return (
    <Button
      name="Archive plan"
      Icon={Archive}
      variant="quiet"
      wordOnDesktop
      onClick={() => {
        onArchiving(true)
        void save(async () => {
          const stayed = rememberScreen()
          const state = putAwayState(await archivePlan(planId))
          if (stayed()) await navigate(paths.home(), { replace: true, state })
        }).then((saved) => saved || onArchiving(false))
      }}
    />
  )
}
