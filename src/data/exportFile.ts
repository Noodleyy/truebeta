// The Export file (docs/export-format.md).
import { useState } from 'react'
import { db } from './db.ts'
import { readTime, rememberTime } from './deviceTime.ts'
import { exportFileMarker, type ExportFile } from './exportFormat.ts'
import { isLive } from './live.ts'

/** Everything, tombstones included, read in one go so that the records agree with each other. */
function readEverything() {
  return db.transaction('r', db.tables, async () => ({
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    sessions: await db.sessions.toArray(),
    plans: await db.plans.toArray(),
    cycles: await db.cycles.toArray(),
    measurements: await db.measurements.toArray(),
    photos: await db.photos.toArray(),
  }))
}

/**
 * What goes into a backup made now: the JSON file, and beside it the pictures of the photos, by id.
 * A deleted photo has none, also when it was not removed from the device yet.
 */
export async function readBackup() {
  const { photos, ...records } = await readEverything()
  const pictures = new Map<string, ArrayBuffer>()
  const file: ExportFile = {
    format: exportFileMarker,
    formatVersion: 5,
    exportedAt: Date.now(),
    appVersion: __APP_VERSION__,
    ...records,
    photos: photos.map(({ bytes, ...photo }) => {
      if (bytes && isLive(photo)) pictures.set(photo.id, bytes)
      return photo
    }),
  }
  return { file, pictures }
}

const twoDigits = (value: number) => String(value).padStart(2, '0')

/** In local date and time. */
function fileName(time: number) {
  const date = new Date(time)
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(twoDigits).join('-')
  const clock = [date.getHours(), date.getMinutes()].map(twoDigits).join('')
  return `truebeta-${day}-${clock}.json`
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

/** Downloads everything but the pictures as one file, and gives the moment it was made. */
async function saveExportFile(): Promise<number> {
  const { file } = await readBackup()
  download(fileName(file.exportedAt), JSON.stringify(file, null, 2))
  return file.exportedAt
}

const lastExportKey = 'last-export'

/**
 * Saving the Export file, and when that was last done on this device. A web app cannot tell whether
 * the download was really kept.
 */
export function useExportFile() {
  const [lastExport, setLastExport] = useState(() => readTime(lastExportKey))

  const saveExport = async () => {
    const exportedAt = await saveExportFile()
    // The file was saved also when its date cannot be remembered.
    rememberTime(lastExportKey, exportedAt)
    setLastExport(exportedAt)
  }

  return { lastExport, saveExport }
}
