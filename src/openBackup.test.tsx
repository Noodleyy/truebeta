import { screen, waitFor, within } from '@testing-library/react'
import { locks } from 'node:worker_threads'
import { afterEach, describe, expect, it, vi } from 'vitest'
// eslint-disable-next-line no-restricted-imports -- to see that nothing was written
import { db } from './data/db.ts'
import sample from './test/fixtures/export-v1.json' with { type: 'json' }
import { renderApp } from './test/renderApp.tsx'
import { busyLock } from './update/useBusy.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

const backup = (content: object | string = sample) =>
  new File(
    [typeof content === 'string' ? content : JSON.stringify(content)],
    'training-tracker-2026-12-23-0930.json',
    { type: 'application/json' },
  )

async function open(file = backup()) {
  const app = renderApp('/settings')
  await app.user.upload(await screen.findByLabelText('Backup file'), file)
  return app
}

const preview = () => screen.findByRole('dialog', { name: 'Open backup' })

const exportDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
}).format(sample.exportedAt)

describe('opening a backup', () => {
  it('shows its date and what a Merge would change, and writes nothing yet', async () => {
    await open()

    const sheet = within(await preview())
    expect(sheet.getByText(`Backup of ${exportDate}`)).toBeDefined()
    expect(sheet.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '5 new',
      '0 updated',
      '0 deleted',
      '3 unchanged',
    ])
    expect(await db.exercises.count()).toBe(0)
  })

  it('merges once confirmed, and says so', async () => {
    const { user } = await open()

    await user.click(within(await preview()).getByRole('button', { name: 'Merge' }))

    expect(await screen.findByText('Backup merged')).toBeDefined()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open backup' })),
    )
    expect(await db.exercises.count()).toBe(3)
  })

  it('writes nothing when it is closed instead', async () => {
    const { user } = await open()

    await user.click(within(await preview()).getByRole('button', { name: 'Close' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.queryByText('Backup merged')).toBeNull()
    expect(await db.exercises.count()).toBe(0)
  })

  it('says which record is at fault, without a preview, and takes the same file again', async () => {
    const faulty = structuredClone(sample)
    Object.assign(faulty.routines[0]!, { mood: 'good' })
    const { user } = await open(backup(faulty))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Nothing was imported. Routine “Lever day” is not valid: check “mood”.',
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await db.exercises.count()).toBe(0)

    await user.upload(screen.getByLabelText('Backup file'), backup())

    expect(await preview()).toBeDefined()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says so when the merge could not be saved', async () => {
    const { user } = await open()
    const sheet = within(await preview())
    vi.spyOn(db.sessions, 'bulkPut').mockRejectedValue(new Error('broken'))

    await user.click(sheet.getByRole('button', { name: 'Merge' }))

    expect((await sheet.findByRole('alert')).textContent).toMatch(/was not saved/i)
    expect(await db.exercises.count()).toBe(0)
  })

  it('keeps a new version waiting for as long as the preview is open', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 Chrome/140.0', locks })
    /** What the tab that applies an update asks for. */
    const isFree = () =>
      locks.request(busyLock, { ifAvailable: true }, (lock) => Promise.resolve(lock !== null))
    const { user } = await open()
    await preview()

    expect(await isFree()).toBe(false)
    await user.click(within(await preview()).getByRole('button', { name: 'Close' }))

    await waitFor(async () => expect(await isFree()).toBe(true))
  })
})
