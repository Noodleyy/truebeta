import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteSession, setSessionNote, startEmptySession } from './data/sessions.ts'
import { rememberFinishedSession } from './install/useInstall.ts'
import { renderApp } from './test/renderApp.tsx'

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

/** Home as it is opened that day, once everything on it is known. */
async function openHome() {
  const app = renderApp('/')
  await screen.findByRole('link', { name: 'New routine' })
  await new Promise((resolve) => setTimeout(resolve, 50))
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
  const installButton = () => screen.queryByRole('button', { name: 'Install app' })
  const offerInstall = () =>
    act(() => void window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })))

  it('shows the backup notice first, and the install card once Home is free', async () => {
    fakeStorage()
    rememberFinishedSession()
    await logASession()
    goTo(7)
    const first = await openHome()
    offerInstall()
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
