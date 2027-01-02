import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import packageJson from '../../../package.json' with { type: 'json' }
// eslint-disable-next-line no-restricted-imports -- for records that would take many screens to make
import { db } from '../../data/db.ts'
import { readImportFile } from '../../data/importFile.ts'
import sample from '../../test/fixtures/export-v1.json' with { type: 'json' }
import sampleV4 from '../../test/fixtures/export-v4.json' with { type: 'json' }
import { renderApp } from '../../test/renderApp.tsx'

/** jsdom cannot download: this keeps what the browser would have saved. */
function watchDownloads() {
  const downloads: { name: string; blob: Blob }[] = []
  const blobs = new Map<string, Blob>()
  Object.assign(URL, {
    createObjectURL: (blob: Blob) => {
      const url = `blob:${blobs.size}`
      blobs.set(url, blob)
      return url
    },
    revokeObjectURL: () => {},
  })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push({ name: this.download, blob: blobs.get(this.href)! })
  })
  return downloads
}

const saveButton = () => screen.findByRole('button', { name: 'Save backup' })

let downloads: ReturnType<typeof watchDownloads>

beforeEach(() => {
  downloads = watchDownloads()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 2, 5, 9, 7))
})

/** What the browser saved last, as data. */
async function savedFile(user: ReturnType<typeof renderApp>['user']) {
  const before = downloads.length
  await user.click(await saveButton())
  await waitFor(() => expect(downloads).toHaveLength(before + 1))
  return JSON.parse(await downloads.at(-1)!.blob.text()) as typeof sample
}

describe('saving a backup', () => {
  it('holds every record as it is stored, Archived ones and tombstones too', async () => {
    await db.table('exercises').bulkAdd(sample.exercises)
    await db.table('routines').bulkAdd(sample.routines)
    await db.table('sessions').bulkAdd(sample.sessions)
    const { user } = renderApp('/settings')

    const { exercises, routines, sessions } = await savedFile(user)

    expect({ exercises, routines, sessions }).toEqual({
      exercises: sample.exercises,
      routines: sample.routines,
      sessions: sample.sessions,
    })
  })

  it('makes a file that reads back as the same records', async () => {
    const { exercises, routines, sessions, plans, cycles } = sampleV4
    const records = { exercises, routines, sessions, plans, cycles }
    for (const [table, list] of Object.entries(records)) await db.table(table).bulkAdd(list)
    const { user } = renderApp('/settings')

    const read = readImportFile(JSON.stringify(await savedFile(user)))

    expect(read).toMatchObject(records)
  })

  it('saves a file named after the local date and time', async () => {
    const { user } = renderApp('/settings')

    await user.click(await saveButton())

    await waitFor(() => expect(downloads).toHaveLength(1))
    expect(downloads[0]!.name).toBe('truebeta-2026-03-05-0907.json')
    expect(JSON.parse(await downloads[0]!.blob.text())).toEqual({
      format: 'truebeta-export',
      formatVersion: 5,
      exportedAt: new Date(2026, 2, 5, 9, 7).getTime(),
      appVersion: packageJson.version,
      exercises: [],
      routines: [],
      sessions: [],
      plans: [],
      cycles: [],
      measurements: [],
      photos: [],
    })
  })
})

describe('the last backup', () => {
  const shown = () => screen.findByText(/^Last backup:|^No backup/)

  it('warns that the file is not encrypted, by the button too', async () => {
    renderApp('/settings')

    const button = await saveButton()

    const warning = screen.getByText(/not encrypted/i)
    expect(button.getAttribute('aria-describedby')!.split(' ')).toContain(warning.id)
  })

  it('says when it was made, and remembers that on the device', async () => {
    const first = renderApp('/settings')
    expect((await shown()).textContent).toBe('No backup made yet')

    await savedFile(first.user)

    await waitFor(async () => expect((await shown()).textContent).toBe('Last backup: 5 Mar 2026'))
    first.unmount()
    renderApp('/settings')
    expect((await shown()).textContent).toBe('Last backup: 5 Mar 2026')
  })

  it('is not in the next file', async () => {
    const { user } = renderApp('/settings')
    await savedFile(user)

    const file = await savedFile(user)

    expect(Object.keys(file)).toEqual([
      ...Object.keys(sample),
      'plans',
      'cycles',
      'measurements',
      'photos',
    ])
  })

  it('saves the file also when the date cannot be remembered', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Not allowed', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Not allowed', 'SecurityError')
    })
    const { user } = renderApp('/settings')

    await savedFile(user)

    expect(await screen.findByText('Last backup: 5 Mar 2026')).toBeDefined()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says so when no file could be made, and keeps the old date', async () => {
    const { user } = renderApp('/settings')
    const button = await saveButton()
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('broken')
    })

    await user.click(button)

    expect((await screen.findByRole('alert')).textContent).toMatch(/was not saved/i)
    expect(downloads).toHaveLength(0)
    expect((await shown()).textContent).toBe('No backup made yet')
  })
})
