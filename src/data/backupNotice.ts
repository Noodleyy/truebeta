// When Home reminds the athlete to make a backup (docs/first-run-install-update.md).
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from './db.ts'
import { readTime, rememberTime } from './deviceTime.ts'
import { isLive } from './live.ts'
import { isKept } from './sessions.ts'
import { useStorageProtection } from './storage.ts'
import { useTimeOfVisit } from './useTimeOfVisit.ts'

const day = 24 * 60 * 60 * 1000

const openedKey = 'opened-backup'
const mergedKey = 'merged-at'

/** The device's data is all in a file that was opened: that counts as backed up when it was made. */
export function rememberOpenedBackup(exportedAt: number) {
  rememberTime(openedKey, exportedAt)
  // What an earlier Merge combined is in this file too, or gone.
  rememberTime(mergedKey, 0)
}

/**
 * A Merge left data from both sides on the device, which no backup holds together. The records keep
 * the timestamps from the file (ADR 0006), so the moment of the change is remembered here.
 */
export const rememberMergedChange = () => rememberTime(mergedKey, Date.now())

/** What the records say. Tombstones count for the dates: a deletion is a change too. */
function readRecords() {
  return db.transaction('r', db.tables, async () => {
    const exercises = await db.exercises.toArray()
    const routines = await db.routines.toArray()
    // Not the empty ones: starting a Session and leaving it is not a change.
    const sessions = (await db.sessions.toArray()).filter(isKept)
    const sessionCount = sessions.filter(isLive).length
    const plans = await db.plans.toArray()
    const cycles = await db.cycles.toArray()
    const measurements = await db.measurements.toArray()
    // From the index, so that no picture is read. Only a change of a photo alone needs it: a photo
    // is made with its measurement.
    const photoChange = (await db.photos.orderBy('updatedAt').lastKey()) as number | undefined
    const all = [...exercises, ...routines, ...sessions, ...plans, ...cycles, ...measurements]
    return {
      // Without anything that is shown there is nothing to lose.
      hasData:
        sessionCount > 0 || [...exercises, ...routines, ...plans, ...measurements].some(isLive),
      firstData: all.reduce((first, { createdAt }) => Math.min(first, createdAt), Infinity),
      lastChange: all.reduce(
        (last, { updatedAt }) => Math.max(last, updatedAt),
        Math.max(readTime(mergedKey) ?? 0, photoChange ?? 0),
      ),
      sessionCount,
      openedBackup: readTime(openedKey),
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
  const lastBackup = Math.max(lastExport ?? 0, records.openedBackup ?? 0)
  if (lastBackup > 0) {
    if (records.lastChange <= lastBackup) return false
    return now - lastBackup > (isProtected ? 30 : 14) * day
  }
  const age = now - records.firstData
  if (isProtected) return age >= 30 * day
  return age >= 7 * day || records.sessionCount >= 3
}

const dismissedKey = 'backup-notice-dismissed'
const hiddenFor = 14 * day

/**
 * Whether the notice is due, and whether it has to name the risk that the browser clears the data.
 * `undefined` while loading.
 */
export function useBackupNotice(lastExport: number | undefined) {
  const records = useLiveQuery(readRecords)
  const { isProtected } = useStorageProtection()
  const [dismissedAt, setDismissedAt] = useState(() => readTime(dismissedKey))
  const now = useTimeOfVisit()

  const dismiss = () => {
    const time = Date.now()
    rememberTime(dismissedKey, time)
    setDismissedAt(time)
  }

  if (!records || isProtected === undefined) return undefined
  const dismissed = dismissedAt !== undefined && now - dismissedAt < hiddenFor
  return {
    due: !dismissed && isDue(records, isProtected, lastExport, now),
    namesRisk: !isProtected,
    dismiss,
  }
}
