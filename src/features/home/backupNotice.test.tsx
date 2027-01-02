import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// eslint-disable-next-line no-restricted-imports -- no screen or function stores a Plan yet
import { db } from '../../data/db.ts'
import {
  deleteSession,
  discardIfEmpty,
  setSessionNote,
  startEmptySession,
} from '../../data/sessions.ts'
import { addMeasurement, deletePhoto } from '../../data/measurements.ts'
import { rememberFinishedSession } from '../../data/install.ts'
import sample from '../../test/fixtures/export-v1.json' with { type: 'json' }
import sampleV4 from '../../test/fixtures/export-v4.json' with { type: 'json' }
import { renderApp } from '../../test/renderApp.tsx'

const day = 24 * 60 * 60 * 1000
const start = new Date(2026, 2, 5, 9, 0).getTime()

const goTo = (daysLater: number) => vi.setSystemTime(start + daysLater * day)

/** The browser's storage permission, which jsdom does not have. */
function fakeStorage({ persisted = false } = {}) {
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 Chrome/140.0',
    storage: {
      persisted: () => Promise.resolve(persisted),
      persist: () => Promise.resolve(persisted),
    },
  })
}

async function logASession() {
  const session = await startEmptySession()
  await setSessionNote(session.id, 'Fingers felt good')
  return session
}

const offerInstall = () =>
  act(() => void window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })))

const installButton = () => screen.queryByRole('button', { name: 'Install app' })

/**
 * Home as it is opened that day, once it knows which card to show: with an install to offer, one of
 * the two is always there.
 */
async function openHome() {
  rememberFinishedSession()
  offerInstall()
  const app = renderApp('/')
  await screen.findByRole('button', { name: /^(Save backup|Install app)$/ })
  return app
}

const notice = () => screen.queryByRole('button', { name: 'Save backup' })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  goTo(0)
})

/** Whether it shows when Home is opened so many days after the start. */
async function noticeOn(daysLater: number) {
  goTo(daysLater)
  const app = await openHome()
  const shown = notice() !== null
  app.unmount()
  return shown
}

/** jsdom cannot download. */
function fakeDownloads() {
  Object.assign(URL, { createObjectURL: () => 'blob:backup', revokeObjectURL: () => {} })
  return vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
}

async function backUpOn(daysLater: number) {
  goTo(daysLater)
  const app = renderApp('/settings')
  await app.user.click(await screen.findByRole('button', { name: 'Save backup' }))
  await screen.findByText(/^Last backup:/)
  app.unmount()
}

async function importOn(daysLater: number, choice: string) {
  goTo(daysLater)
  const app = renderApp('/settings')
  await app.user.upload(
    await screen.findByLabelText('Backup file'),
    new File([JSON.stringify(sample)], 'backup.json', { type: 'application/json' }),
  )
  if (choice === 'Replace') await app.user.click(await screen.findByLabelText('Replace'))
  await app.user.click(await screen.findByRole('button', { name: choice }))
  await screen.findByText(/^(Backup merged|All data replaced)$/)
  app.unmount()
}

/** A day on which every record in the sample file is old. */
const afterSample = (sample.exportedAt - start) / day + 1

const answer = async (text: RegExp) => {
  const said = await screen.findByText(text)
  await waitFor(() => expect(document.activeElement).toBe(said))
}

afterEach(() => {
  // What the browser offered is gone once the app is installed.
  act(() => void window.dispatchEvent(new Event('appinstalled')))
  vi.unstubAllGlobals()
})

describe('the backup notice before a first backup, with storage refused', () => {
  it('appears 7 days after the first data, naming the risk', async () => {
    fakeStorage()
    await logASession()

    goTo(6.9)
    const early = await openHome()
    expect(notice()).toBeNull()
    early.unmount()

    goTo(7)
    await openHome()
    expect(notice()).not.toBeNull()
    expect(screen.getByText(/browser may clear your data/i)).toBeDefined()
  })
})

describe('the backup notice before a first backup', () => {
  it('appears after 3 Sessions when storage was refused', async () => {
    fakeStorage()
    await logASession()
    await logASession()
    expect(await noticeOn(0)).toBe(false)

    await logASession()

    expect(await noticeOn(0)).toBe(true)
  })

  it('appears only after 30 days when storage was granted, without naming a risk', async () => {
    fakeStorage({ persisted: true })
    await logASession()
    await logASession()
    await logASession()
    expect(await noticeOn(29.9)).toBe(false)

    goTo(30)
    await openHome()

    expect(notice()).not.toBeNull()
    expect(screen.queryByText(/clear your data/i)).toBeNull()
  })

  it('stays away without any data', async () => {
    fakeStorage()
    expect(await noticeOn(0)).toBe(false)
    expect(await noticeOn(90)).toBe(false)
  })
})

describe('the backup notice after a backup', () => {
  it.each([
    ['granted', true, 30],
    ['refused', false, 14],
  ])('comes back %s more than %i days later, after a change', async (_, persisted, days) => {
    fakeStorage({ persisted })
    fakeDownloads()
    await logASession()
    await backUpOn(1)
    goTo(2)
    await logASession()

    expect(await noticeOn(1 + Number(days))).toBe(false)
    expect(await noticeOn(1.1 + Number(days))).toBe(true)
  })

  it('stays away while nothing has changed', async () => {
    fakeStorage()
    fakeDownloads()
    await logASession()
    await backUpOn(1)

    expect(await noticeOn(400)).toBe(false)
  })

  it('counts a deletion as a change', async () => {
    fakeStorage()
    fakeDownloads()
    await logASession()
    const session = await logASession()
    await backUpOn(1)
    goTo(2)
    await deleteSession(session.id)

    expect(await noticeOn(20)).toBe(true)
  })
})

describe('a Pancake measurement and the backup notice', () => {
  const fields = { measuredAt: 1, angle: 70, touchPoints: [], note: '' }
  const photo = { bytes: new Uint8Array([1]).buffer, width: 1, height: 1 }

  it('counts the measurement as data, and deleting its photo as a change', async () => {
    fakeStorage()
    fakeDownloads()
    const { id } = await addMeasurement(fields, photo)
    expect(await noticeOn(7)).toBe(true)
    await backUpOn(8)
    expect(await noticeOn(30)).toBe(false)

    goTo(31)
    await deletePhoto(id)

    expect(await noticeOn(31)).toBe(true)
  })
})

describe('what counts as a change', () => {
  it.each(['plans', 'cycles'] as const)('counts a change to one of the %s', async (kind) => {
    fakeStorage()
    fakeDownloads()
    await logASession()
    const record = { ...sampleV4[kind][0]!, createdAt: start, updatedAt: start }
    await db.table(kind).add(record)
    await backUpOn(1)
    goTo(2)
    await db.table(kind).update(record.id, { updatedAt: Date.now() })

    expect(await noticeOn(20)).toBe(true)
  })

  it('leaves out a Session that was started and left empty', async () => {
    fakeStorage()
    fakeDownloads()
    await logASession()
    await backUpOn(1)
    goTo(2)
    await discardIfEmpty((await startEmptySession()).id)
    await startEmptySession()

    expect(await noticeOn(100)).toBe(false)
  })

  it.each(['Merge', 'Replace'])(
    'leaves out what a %s brought onto a new device, until something is changed',
    async (choice) => {
      fakeStorage()
      await importOn(afterSample + 40, choice)

      rememberFinishedSession()
      offerInstall()
      const unchanged = renderApp('/')
      await screen.findByRole('button', { name: 'Install app' })
      expect(notice()).toBeNull()
      unchanged.unmount()

      await logASession()
      await openHome()
      expect(notice()).not.toBeNull()
    },
  )
})

describe('a Merge and the backup notice', () => {
  it('counts older records brought in next to data of this device as a change', async () => {
    fakeStorage()
    fakeDownloads()
    await logASession()
    await backUpOn(afterSample)

    await importOn(afterSample + 1, 'Merge')

    expect(await noticeOn(afterSample + 14)).toBe(false)
    expect(await noticeOn(afterSample + 14.1)).toBe(true)
  })

  it('is forgotten once all data is replaced by a file', async () => {
    fakeStorage()
    fakeDownloads()
    await logASession()
    await backUpOn(afterSample)
    await importOn(afterSample + 1, 'Merge')

    await importOn(afterSample + 2, 'Replace')

    expect(await noticeOn(afterSample + 100)).toBe(false)
  })

  it('does not count a Merge that changes nothing', async () => {
    fakeStorage()
    fakeDownloads()
    await importOn(afterSample, 'Merge')
    await logASession()
    await backUpOn(afterSample + 1)

    await importOn(afterSample + 2, 'Merge')

    expect(await noticeOn(afterSample + 100)).toBe(false)
  })

  it('is not put off by a Session that was started and left empty on a new device', async () => {
    fakeStorage()
    await discardIfEmpty((await startEmptySession()).id)

    await importOn(afterSample + 40, 'Merge')

    rememberFinishedSession()
    offerInstall()
    renderApp('/')
    await screen.findByRole('button', { name: 'Install app' })
    expect(notice()).toBeNull()
  })
})

describe('while the app stays open', () => {
  it('looks again when the athlete comes back to it', async () => {
    fakeStorage()
    await logASession()
    await openHome()
    expect(notice()).toBeNull()

    goTo(7)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))

    await waitFor(() => expect(notice()).not.toBeNull())
  })

  it('follows storage that is granted after Home was opened', async () => {
    let persisted = false
    let grant!: () => void
    const answer = new Promise<void>((resolve) => (grant = resolve))
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 Chrome/140.0',
      storage: {
        persisted: () => Promise.resolve(persisted),
        persist: async () => {
          await answer
          persisted = true
          return true
        },
      },
    })
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(display-mode: standalone)',
    }))
    await logASession()
    goTo(8)

    // Installed, the app asks on every start, and the answer comes after Home.
    renderApp('/')

    await screen.findByRole('button', { name: 'Save backup' })
    grant()
    await waitFor(() => expect(notice()).toBeNull())
  })
})

describe('the button of the backup notice', () => {
  it('saves a backup right away, after which the notice is gone', async () => {
    fakeStorage()
    const download = fakeDownloads()
    await logASession()
    goTo(7)
    const { user, unmount } = await openHome()
    const button = notice()!
    const warning = screen.getByText(/not encrypted/i)
    expect(button.getAttribute('aria-describedby')).toBe(warning.id)

    await user.click(button)

    await answer(/download started/i)
    expect(download).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(notice()).toBeNull())
    unmount()
    expect(await noticeOn(7)).toBe(false)
  })

  it('says so when no backup could be made, and stays', async () => {
    fakeStorage()
    fakeDownloads()
    Object.assign(URL, {
      createObjectURL: () => {
        throw new Error('broken')
      },
    })
    await logASession()
    goTo(7)
    const { user } = await openHome()

    await user.click(notice()!)

    expect((await screen.findByRole('alert')).textContent).toMatch(/was not saved/i)
    expect(notice()).not.toBeNull()
  })
})

describe('a dismissed backup notice', () => {
  it('is hidden for 14 days', async () => {
    fakeStorage()
    await logASession()
    goTo(7)
    const { user, unmount } = await openHome()

    await user.click(screen.getByRole('button', { name: 'Dismiss' }))

    await answer(/save a backup from settings/i)
    await waitFor(() => expect(notice()).toBeNull())
    unmount()
    expect(await noticeOn(20.9)).toBe(false)
    expect(await noticeOn(21)).toBe(true)
  })
})

describe('one card at a time', () => {
  it('shows the backup notice first, and the install card once Home is free', async () => {
    fakeStorage()
    await logASession()
    goTo(7)
    const first = await openHome()
    expect(notice()).not.toBeNull()
    expect(installButton()).toBeNull()

    await first.user.click(screen.getByRole('button', { name: 'Dismiss' }))

    // Not in the same visit: it would pop up where the athlete just dismissed something.
    await answer(/save a backup from settings/i)
    expect(installButton()).toBeNull()
    first.unmount()

    await openHome()
    expect(installButton()).not.toBeNull()
    expect(notice()).toBeNull()
  })
})
