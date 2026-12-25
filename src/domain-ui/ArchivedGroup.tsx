import { ArchiveRestore } from 'lucide-react'
import { useState } from 'react'
import type { Kind } from '../data/archive.ts'
import { Alert } from '../ui/Alert.tsx'
import { IconButton } from '../ui/Button.tsx'
import { Disclosure } from '../ui/Disclosure.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { usePutAway } from './usePutAway.ts'
import { useSave } from '../ui/useSave.ts'

/** The collapsed group at the end of a list, from which the athlete brings one back. */
export function ArchivedGroup({
  kind,
  items,
  markedId,
}: {
  kind: Kind
  /** With `to` when there is something left to look at. */
  items: { id: string; name: string; to?: string | undefined }[]
  /** The one that stands beside the list. The group opens for it, and stays open. */
  markedId?: string | undefined
}) {
  const { restore } = usePutAway()
  const { error, save } = useSave()
  const [opened, setOpened] = useState(false)
  if (!opened && items.some((item) => item.id === markedId)) setOpened(true)
  if (items.length === 0) return null
  return (
    <Disclosure summary="Archived" open={opened}>
      <ul aria-label={`Archived ${kind}s`} className="divide-y divide-edge border-t border-edge">
        {items.map(({ id, name, to }) => (
          <li key={id} className="flex items-center gap-2 pr-2">
            {to === undefined ? (
              <span className="min-w-0 flex-1 px-4 py-2 break-words">{name}</span>
            ) : (
              <ListLink
                to={to}
                aria-current={id === markedId ? 'true' : undefined}
                className="min-w-0 flex-1 break-words"
              >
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
    </Disclosure>
  )
}
