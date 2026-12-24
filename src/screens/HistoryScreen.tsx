import { useEffect, useRef, useState } from 'react'
import { useRoutinesById } from '../data/routines.ts'
import { useSessions } from '../data/sessions.ts'
import { paths } from '../routes.ts'
import { EmptyHint } from '../ui/EmptyHint.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { RoutineBadge } from '../ui/RoutineBadge.tsx'
import { Screen } from '../ui/Screen.tsx'
import { sessionDate, sessionName, sessionRoutine } from './session/describeSession.ts'
import { UndoMessage } from './UndoMessage.tsx'
import { useDeletedSession } from './useDeletedSession.ts'

export function HistoryScreen() {
  const sessions = useSessions()
  const routines = useRoutinesById()
  const { deleted, restore } = useDeletedSession()
  const [restored, setRestored] = useState<string>()
  const undoButton = useRef<HTMLButtonElement>(null)
  const restoredLink = useRef<HTMLAnchorElement>(null)
  const isBack = !!routines && !!sessions?.some((session) => session.id === restored)

  // The button that was pressed to delete is gone with its screen, and Undo goes once it is used.
  useEffect(() => {
    if (deleted) undoButton.current?.focus()
  }, [deleted])
  useEffect(() => {
    if (isBack) restoredLink.current?.focus()
  }, [isBack])

  return (
    <Screen title="History">
      <UndoMessage
        message={deleted && `${deleted.name} deleted`}
        undoRef={undoButton}
        onUndo={async () => {
          if (!deleted) return
          await restore(deleted.id)
          setRestored(deleted.id)
        }}
      />
      {sessions?.length === 0 && (
        <EmptyHint
          picture={
            <div className="flex items-center gap-3">
              <RoutineBadge />
              <span className="flex flex-col gap-2">
                <span className="h-3 w-32 rounded-full bg-edge" />
                <span className="h-3 w-20 rounded-full bg-edge" />
              </span>
            </div>
          }
        >
          Your sessions will show up here.
        </EmptyHint>
      )}
      {sessions !== undefined && sessions.length > 0 && routines && (
        <ul aria-label="Sessions" className="divide-y divide-edge rounded-2xl bg-card">
          {sessions.map((session) => {
            const routine = sessionRoutine(session, routines)
            return (
              <li key={session.id}>
                <ListLink
                  ref={session.id === restored ? restoredLink : null}
                  to={paths.summary(session.id)}
                  row
                >
                  <RoutineBadge icon={routine?.icon} colour={routine?.colour} />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-bold break-words">{sessionName(session, routines)}</span>
                    <span className="text-muted">{sessionDate(session)}</span>
                  </span>
                </ListLink>
              </li>
            )
          })}
        </ul>
      )}
    </Screen>
  )
}
