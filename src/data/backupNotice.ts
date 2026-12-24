// When Home reminds the athlete to make a backup (docs/first-run-install-update.md).
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from './db.ts'
import { isLive } from './live.ts'
import { isKept } from './sessions.ts'
import { useStorageProtection } from './storage.ts'

const day = 24 * 60 * 60 * 1000

/** What the records say. Tombstones count for the dates: a deletion is a change too. */
function readRecords() {
  return db.transaction('r', [db.exercises, db.routines, db.sessions], async () => {
    const exercises = await db.exercises.toArray()
    const routines = await db.routines.toArray()
    const sessions = await db.sessions.toArray()
    const keptSessions = sessions.filter((session) => isLive(session) && isKept(session))
    const all = [...exercises, ...routines, ...sessions]
    return {
      // Without anything that is shown there is nothing to lose.
      hasData: keptSessions.length > 0 || [...exercises, ...routines].some(isLive),
      firstData: all.reduce((first, { createdAt }) => Math.min(first, createdAt), Infinity),
      lastChange: all.reduce((last, { updatedAt }) => Math.max(last, updatedAt), 0),
      sessions: keptSessions.length,
    }
  })
}

type Records = Awaited<ReturnType<typeof readRecords>>

function isDue(
  records: Records,
  isProtected: boolean,
  lastExport: number | undefined,
  now: number,
) {
  if (!records.hasData) return false
  if (lastExport !== undefined) {
    if (records.lastChange <= lastExport) return false
    return now - lastExport > (isProtected ? 30 : 14) * day
  }
  const age = now - records.firstData
  if (isProtected) return age >= 30 * day
  return age >= 7 * day || records.sessions >= 3
}

// Device-only state: it is not in the Export file.
const dismissedKey = 'backup-notice-dismissed'

function readDismissed(): number | undefined {
  try {
    return Number(localStorage.getItem(dismissedKey)) || undefined
  } catch {
    return undefined
  }
}

function rememberDismissed(time: number) {
  try {
    localStorage.setItem(dismissedKey, String(time))
  } catch {
    // Without web storage it only holds for this visit.
  }
}

/**
 * Whether the notice is due, and whether it has to name the risk that the browser clears the data.
 * `undefined` while loading.
 */
export function useBackupNotice(lastExport: number | undefined) {
  const records = useLiveQuery(readRecords)
  const { isProtected } = useStorageProtection()
  const [dismissedAt, setDismissedAt] = useState(readDismissed)
  // The moment Home was opened: the notice does not appear while the athlete is looking at it.
  const [now] = useState(() => Date.now())

  const dismiss = () => {
    const time = Date.now()
    rememberDismissed(time)
    setDismissedAt(time)
  }

  if (!records || isProtected === undefined) return undefined
  const dismissed = dismissedAt !== undefined && now - dismissedAt < 14 * day
  return {
    due: !dismissed && isDue(records, isProtected, lastExport, now),
    risk: !isProtected,
    dismiss,
  }
}
