import { ArchiveRestore, ChevronRight } from 'lucide-react'
import type { Kind } from '../data/archive.ts'
import { Alert } from '../ui/Alert.tsx'
import { IconButton } from '../ui/Button.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { usePutAway } from './usePutAway.ts'
import { useSave } from './useSave.ts'

/** The collapsed group at the end of a list, from which the athlete brings one back. */
export function ArchivedGroup({
  kind,
  items,
}: {
  kind: Kind
  /** With `to` when there is something left to look at. */
  items: { id: string; name: string; to?: string | undefined }[]
}) {
  const { restore } = usePutAway()
  const { error, save } = useSave()
  if (items.length === 0) return null
  return (
    <details className="group rounded-2xl bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 font-bold text-muted -outline-offset-2">
        <ChevronRight aria-hidden className="size-5 group-open:rotate-90" />
        Archived
      </summary>
      <ul aria-label={`Archived ${kind}s`} className="divide-y divide-edge border-t border-edge">
        {items.map(({ id, name, to }) => (
          <li key={id} className="flex items-center gap-2 pr-2">
            {to === undefined ? (
              <span className="min-w-0 flex-1 px-4 py-2 break-words">{name}</span>
            ) : (
              <ListLink to={to} className="min-w-0 flex-1 break-words">
                {name}
              </ListLink>
            )}
            <IconButton
              name={`Bring back ${name}`}
              Icon={ArchiveRestore}
              variant="quiet"
              onClick={() => void save(() => restore(kind, id))}
            />
          </li>
        ))}
      </ul>
      {error && <Alert>{error}</Alert>}
    </details>
  )
}
