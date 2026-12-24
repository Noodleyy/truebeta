// The Export file (docs/export-format.md).
import { useState } from 'react'
import { db } from './db.ts'
import { exportFileMarker, type ExportFile } from './exportFormat.ts'

/** Everything, tombstones included, read in one go so that the records agree with each other. */
function readEverything() {
  return db.transaction('r', [db.exercises, db.routines, db.sessions], async () => ({
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    sessions: await db.sessions.toArray(),
  }))
}

const twoDigits = (value: number) => String(value).padStart(2, '0')

/** In local date and time. */
function fileName(time: number) {
  const date = new Date(time)
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(twoDigits).join('-')
  const clock = [date.getHours(), date.getMinutes()].map(twoDigits).join('')
  return `training-tracker-${day}-${clock}.json`
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Not at once: the browser may still be reading it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Downloads everything as one file, and gives the moment it was made. */
async function saveExportFile(): Promise<number> {
  const records = await readEverything()
  const exportedAt = Date.now()
  const file: ExportFile = {
    format: exportFileMarker,
    formatVersion: 1,
    exportedAt,
    appVersion: __APP_VERSION__,
    ...records,
  }
  download(fileName(exportedAt), JSON.stringify(file, null, 2))
  return exportedAt
}

// Device-only state: it is not in the file.
const lastExportKey = 'last-export'

function readLastExport(): number | undefined {
  try {
    return Number(localStorage.getItem(lastExportKey)) || undefined
  } catch {
    return undefined
  }
}

function rememberExport(time: number) {
  try {
    localStorage.setItem(lastExportKey, String(time))
  } catch {
    // The file was saved all the same: only the date is forgotten.
  }
}

/**
 * Saving the Export file, and when that was last done on this device. A web app cannot tell whether
 * the download was really kept.
 */
export function useExportFile() {
  const [lastExport, setLastExport] = useState(readLastExport)

  const saveExport = async () => {
    const exportedAt = await saveExportFile()
    rememberExport(exportedAt)
    setLastExport(exportedAt)
  }

  return { lastExport, saveExport }
}
