/* eslint-disable */
// PROTOTYPE for ticket 194, throwaway. The phone test of ticket 195: a log that survives Android closing the app.
import { useSyncExternalStore } from 'react'

const LOG = 'PROTOTYPE-194-log'
const WAITING = 'PROTOTYPE-194-waiting'
const ANSWERS = 'PROTOTYPE-194-answers'
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((each) => each())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const time = () => new Date().toLocaleTimeString('en-GB')

export function log(line: string) {
  localStorage.setItem(LOG, `${localStorage.getItem(LOG) ?? ''}${time()} ${line}\n`)
  changed()
}
export const useLog = () => useSyncExternalStore(subscribe, () => localStorage.getItem(LOG) ?? '')
export function clearLog() {
  localStorage.removeItem(LOG)
  localStorage.removeItem(ANSWERS)
  changed()
}

export const waitFor = (route: string) => localStorage.setItem(WAITING, route)
export const cameBack = () => localStorage.removeItem(WAITING)
const lost = localStorage.getItem(WAITING)
if (lost) {
  cameBack()
  log(`THE APP WAS CLOSED OR RELOADED while "${lost}" was open`)
}

export const questions = [
  'Choose: was the camera in the menu?',
  'Take: did the camera open?',
  'Take: does that camera have a self-timer?',
  'Take: is that photo in the gallery afterwards?',
  'A standing and a lying photo: both the right way up?',
  'Strict tracking protection: dots or noise in the photo?',
  '40 MB zip: could you find it and pick it again?',
]
export const useAnswers = () =>
  JSON.parse(
    useSyncExternalStore(subscribe, () => localStorage.getItem(ANSWERS) ?? '{}'),
  ) as Record<string, string>
export function answer(question: string, value: string) {
  const all = JSON.parse(localStorage.getItem(ANSWERS) ?? '{}') as Record<string, string>
  localStorage.setItem(ANSWERS, JSON.stringify({ ...all, [question]: value }))
  changed()
}
export const report = (readings: string) =>
  [
    navigator.userAgent,
    matchMedia('(display-mode: standalone)').matches ? 'Installed app' : 'In a browser tab',
    `Screen ${innerWidth}×${innerHeight}, ${devicePixelRatio} pixels per px`,
    '',
    ...questions.map(
      (each) =>
        `${each} ${(JSON.parse(localStorage.getItem(ANSWERS) ?? '{}') as Record<string, string>)[each] ?? '-'}`,
    ),
    '',
    localStorage.getItem(LOG) ?? '',
    readings,
  ].join('\n')

// A zip without compression: 260 files of 155 kB, as after five years of one photo a week.
const table = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
function crc32(bytes: Uint8Array) {
  let c = 0xffffffff
  for (const byte of bytes) c = table[(c ^ byte) & 255]! ^ (c >>> 8)
  return ~c >>> 0
}
export function saveZip() {
  const start = performance.now()
  const parts: BlobPart[] = []
  const list: BlobPart[] = []
  let offset = 0
  let listSize = 0
  const count = 260
  for (let n = 0; n < count; n++) {
    const data = new Uint8Array(155_000)
    for (let at = 0; at < data.length; at += 65536)
      crypto.getRandomValues(data.subarray(at, at + 65536))
    const name = new TextEncoder().encode(`photos/${n}.jpg`)
    const crc = crc32(data)
    const header = new DataView(new ArrayBuffer(30))
    header.setUint32(0, 0x04034b50, true)
    header.setUint16(4, 20, true)
    header.setUint16(12, 33, true)
    header.setUint32(14, crc, true)
    header.setUint32(18, data.length, true)
    header.setUint32(22, data.length, true)
    header.setUint16(26, name.length, true)
    const entry = new DataView(new ArrayBuffer(46))
    entry.setUint32(0, 0x02014b50, true)
    entry.setUint16(4, 20, true)
    entry.setUint16(6, 20, true)
    entry.setUint16(14, 33, true)
    entry.setUint32(16, crc, true)
    entry.setUint32(20, data.length, true)
    entry.setUint32(24, data.length, true)
    entry.setUint16(28, name.length, true)
    entry.setUint32(42, offset, true)
    parts.push(header.buffer, name, data)
    list.push(entry.buffer, name)
    offset += 30 + name.length + data.length
    listSize += 46 + name.length
  }
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, count, true)
  end.setUint16(10, count, true)
  end.setUint32(12, listSize, true)
  end.setUint32(16, offset, true)
  const blob = new Blob([...parts, ...list, end.buffer], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'truebeta-prototype-194.zip'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  log(
    `Zip of ${(blob.size / 1e6).toFixed(1)} MB made in ${Math.round(performance.now() - start)} ms`,
  )
}
export async function openZip(file: File) {
  const start = performance.now()
  const end = new DataView(await file.slice(-22).arrayBuffer())
  const good = end.getUint32(0, true) === 0x06054b50
  const count = good ? end.getUint16(10, true) : 0
  let at = good ? end.getUint32(16, true) : 0
  const list = new DataView(await file.slice(at).arrayBuffer())
  at = 0
  let sound = 0
  for (let n = 0; n < count; n++) {
    const size = list.getUint32(at + 20, true)
    const nameLength = list.getUint16(at + 28, true)
    const from = list.getUint32(at + 42, true) + 30 + nameLength
    const data = new Uint8Array(await file.slice(from, from + size).arrayBuffer())
    if (crc32(data) === list.getUint32(at + 16, true)) sound++
    at += 46 + nameLength
  }
  log(
    `Opened "${file.name}", type "${file.type}", ${(file.size / 1e6).toFixed(1)} MB: ${good ? `${sound} of ${count} files sound` : 'NOT A ZIP OF OURS'}, in ${Math.round(performance.now() - start)} ms`,
  )
}
