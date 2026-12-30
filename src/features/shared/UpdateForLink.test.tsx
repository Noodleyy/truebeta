import { act, renderHook, screen } from '@testing-library/react'
import { locks } from 'node:worker_threads'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeShareLink } from '../../data/shareLink.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { useBusy } from '../../ui/useBusy.ts'

/** A link of a later version of the format, with nothing this app can read behind the number. */
const newer = '/shared#2-whatever_comes~later'

async function expiredLink() {
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  const routine = {
    ...stamp,
    id: 'routine',
    name: 'Pull day',
    icon: 'power' as const,
    colour: 1 as const,
    prescriptions: [
      { id: 'p', exerciseId: 'pull', sets: { min: 3, max: 3 }, amount: { min: 5, max: 5 } },
    ],
  }
  const pullUp = { ...stamp, id: 'pull', name: 'Pull-up', measureType: 'reps' as const }
  return (await makeShareLink('/shared', routine, [pullUp], 7, new Date(2020, 0, 1))).url
}

/**
 * What jsdom does not have: a service worker and Web Locks, which are Node's own here. `update`
 * says what looking for a new version brings.
 */
function fakeServiceWorker({ update = 'finds one' } = {}) {
  const postMessage = vi.fn()
  const registration = {
    active: {},
    installing: null,
    waiting: null as { postMessage: typeof postMessage } | null,
    update: vi.fn(() => {
      if (update === 'fails') return Promise.reject(new TypeError('No connection'))
      if (update === 'finds one') registration.waiting = { postMessage }
      return Promise.resolve()
    }),
  }
  const container = Object.assign(new EventTarget(), {
    ready: new Promise(() => {}),
    getRegistration: () => Promise.resolve(registration),
  })
  const stub = { userAgent: 'Mozilla/5.0 Chrome/140.0', onLine: true, locks }
  vi.stubGlobal('navigator', { ...stub, serviceWorker: container })
  return {
    registration,
    /** The message that makes the waiting version take over. */
    postMessage,
    takeOver: () => container.dispatchEvent(new Event('controllerchange')),
    goOffline: () =>
      vi.stubGlobal('navigator', { ...stub, onLine: false, serviceWorker: container }),
  }
}

const looking = () => screen.findByText('Looking for an update…')
const message = () =>
  screen.findByRole('heading', { level: 1, name: 'This link needs a newer TrueBeta' })
const takenOver = (postMessage: () => void) =>
  vi.waitFor(() => expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' }))
const fifteenSeconds = () => act(() => vi.advanceTimersByTimeAsync(15_000))

beforeEach(() => {
  // The rest of the clock stays real: the database waits on it.
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] })
})

describe('A link from a newer version', () => {
  it('lets the new version that it finds take over, and says so meanwhile', async () => {
    const { postMessage } = fakeServiceWorker()
    renderApp(newer)

    await looking()
    await takenOver(postMessage)
    expect(screen.queryByRole('heading', { name: 'This link needs a newer TrueBeta' })).toBeNull()
  })

  it('says after 15 seconds that it needs a newer TrueBeta, and leads Home', async () => {
    fakeServiceWorker()
    const { user } = renderApp(newer)
    await looking()

    await fifteenSeconds()

    await message()
    expect(
      screen.getByText(
        'Updating did not work just now. Connect to the internet and open the link again.',
      ),
    ).toBeDefined()
    await user.click(screen.getByRole('link', { name: 'Go to Home' }))
    await screen.findByRole('heading', { level: 1, name: 'Home' })
  })

  it.each(['finds none', 'fails'] as const)(
    'says so at once when looking for an update %s',
    async (update) => {
      const { registration } = fakeServiceWorker({ update })
      renderApp(newer)

      await message()
      expect(registration.update).toHaveBeenCalled()
    },
  )

  it('says so at once without a service worker', async () => {
    renderApp(newer)

    await message()
  })

  it('says so at once when offline', async () => {
    const { postMessage, goOffline } = fakeServiceWorker()
    goOffline()
    renderApp(newer)

    await message()
    expect(postMessage).not.toHaveBeenCalled()
  })

  it('never takes over while another tab is busy, and gives up', async () => {
    const { postMessage } = fakeServiceWorker()
    const tab = renderHook(useBusy)
    renderApp(newer)
    await looking()

    await fifteenSeconds()
    await message()
    tab.unmount()
    await act(() => vi.advanceTimersByTimeAsync(3000))

    expect(postMessage).not.toHaveBeenCalled()
  })

  it('does not look again after the reload for this link, but does for another', async () => {
    const first = fakeServiceWorker()
    const before = renderApp(newer)
    await takenOver(first.postMessage)
    first.takeOver()
    before.unmount()

    const second = fakeServiceWorker()
    const after = renderApp(newer)
    await message()
    // Once, as the app does whenever it opens.
    expect(second.registration.update).toHaveBeenCalledTimes(1)
    after.unmount()

    const third = fakeServiceWorker()
    renderApp('/shared#3-another')
    await takenOver(third.postMessage)
  })

  it.each([
    ['damaged', 'This link is not complete', () => Promise.resolve('/shared#1-eJwnonsensez')],
    ['expired', 'This link has expired', expiredLink],
  ])('is not what a %s link is: nothing looks for an update', async (_, title, link) => {
    const path = await link()
    const { registration } = fakeServiceWorker()
    renderApp(path)

    await screen.findByRole('heading', { level: 1, name: title })

    // Once, as the app does whenever it opens.
    expect(registration.update).toHaveBeenCalledTimes(1)
  })
})
