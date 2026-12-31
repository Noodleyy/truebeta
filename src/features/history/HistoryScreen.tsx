import { useEffect, useRef, useState } from 'react'
import { useRoutinesById } from '../../data/routines.ts'
import { useSessions } from '../../data/sessions.ts'
import { paths } from '../../domain-ui/routes.ts'
import { EmptyHint } from '../../ui/EmptyHint.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { RoutineBadge } from '../../domain-ui/RoutineBadge.tsx'
import { Screen } from '../../domain-ui/Screen.tsx'
import { sessionDate, sessionName, sessionRoutine } from '../../domain-ui/describeSession.ts'
import { UndoMessage } from '../../ui/UndoMessage.tsx'
import { useDeletedSession } from '../../domain-ui/useDeletedSession.ts'
import { PlanName } from '../../prototype136/bits.tsx'
import { Card } from '../../ui/Card.tsx'

export function HistoryScreen({
  markedId,
}: {
  /** The Session that stands beside the list, from 1024 px. */
  markedId?: string | undefined
}) {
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
        <ul data-motion-list aria-label="Sessions" className="flex flex-col gap-3">
          {sessions.map((session) => {
            const routine = sessionRoutine(session, routines)
            return (
              <Card as="li" key={session.id}>
                <ListLink
                  ref={session.id === restored ? restoredLink : null}
                  to={paths.summary(session.id)}
                  row
                  aria-current={session.id === markedId ? 'true' : undefined}
                >
                  <RoutineBadge icon={routine?.icon} colour={routine?.colour} />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-bold break-words">{sessionName(session, routines)}</span>
                    <PlanName routineId={session.routineId} />
                    <span className="text-muted">{sessionDate(session)}</span>
                  </span>
                </ListLink>
              </Card>
            )
          })}
        </ul>
      )}
    </Screen>
  )
}
