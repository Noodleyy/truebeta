import { render, renderHook, screen } from '@testing-library/react'
import { locks } from 'node:worker_threads'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { startEmptySession } from './data/sessions.ts'
import { renderApp } from './test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from './test/routineSteps.ts'
import { Sheet } from './ui/Sheet.tsx'
import { useBusy } from './update/useBusy.ts'

/**
 * What jsdom does not have: a service worker with a new version waiting, and Web Locks, which are
 * Node's own here.
 */
function fakeServiceWorker({ installed = true, waiting = true } = {}) {
  const registration = {
    active: installed ? {} : null,
    waiting: waiting ? { postMessage: vi.fn() } : null,
    update: vi.fn(() => Promise.resolve()),
  }
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 Chrome/140.0',
    locks,
    serviceWorker: {
      ready: new Promise(() => {}),
      getRegistration: () => Promise.resolve(registration),
    },
  })
  return {
    registration,
    /** The message that makes the waiting version take over. */
    activate: registration.waiting?.postMessage,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Longer than the app takes to look again. */
const aWhile = () => new Promise((resolve) => setTimeout(resolve, 1500))

/** A second tab on the same origin: it shares the locks. */
async function otherTab(path: string, shows: string) {
  const tab = renderApp(path)
  await tab.findByRole('heading', { level: 1, name: shows })
  return tab
}

describe('A new version', () => {
  it('takes over on Home', async () => {
    const { activate } = fakeServiceWorker()
    renderApp('/')

    await vi.waitFor(() => expect(activate).toHaveBeenCalledWith({ type: 'SKIP_WAITING' }))
  })

  it('waits during a Session, and takes over on Home', async () => {
    const { registration } = fakeServiceWorker({ waiting: false })
    const { user } = renderApp('/')
    await startRoutine(user, 'Pull day')
    await addNewExercise(user, 'Pull-up', 'Reps')
    await saveRoutine(user)
    await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
    await screen.findByRole('button', { name: 'Log set' })
    const postMessage = vi.fn()
    registration.waiting = { postMessage }

    await aWhile()
    expect(postMessage).not.toHaveBeenCalled()
    await user.click(screen.getByRole('link', { name: 'Home' }))

    await vi.waitFor(() => expect(postMessage).toHaveBeenCalled())
  })

  /** The new version waits for as long as `close` has not been called. */
  async function expectWaitsFor(open: () => Promise<() => void> | (() => void)) {
    const { activate } = fakeServiceWorker()
    const close = await open()

    renderApp('/')
    await aWhile()
    expect(activate).not.toHaveBeenCalled()
    close()

    await vi.waitFor(() => expect(activate).toHaveBeenCalled(), { timeout: 3000 })
  }

  it('waits while another tab shows an editor', async () => {
    await expectWaitsFor(async () => (await otherTab('/routines/new', 'New routine')).unmount)
  })

  it('waits while another tab shows a Session', async () => {
    const session = await startEmptySession()

    await expectWaitsFor(async () => {
      const tab = await otherTab(`/sessions/${session.id}`, 'Session')
      return tab.unmount
    })
  })

  it('waits while another tab shows the summary of a Session, with its note', async () => {
    const session = await startEmptySession()

    await expectWaitsFor(async () => {
      const tab = await otherTab(`/sessions/${session.id}/summary`, 'Session')
      return tab.unmount
    })
  })

  it('waits while a sheet is open', async () => {
    await expectWaitsFor(
      () =>
        render(
          <Sheet title="Any" onClose={() => {}}>
            content
          </Sheet>,
        ).unmount,
    )
  })

  // How a later screen marks itself, for example an import.
  it('waits while anything says that its tab is busy', async () => {
    await expectWaitsFor(() => renderHook(useBusy).unmount)
  })
})

describe('Looking for a new version', () => {
  it('happens when the app opens and when it returns to the foreground', async () => {
    const { registration } = fakeServiceWorker({ waiting: false })
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    renderApp('/history')
    await vi.waitFor(() => expect(registration.update).toHaveBeenCalledTimes(1))

    visibility.mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    visibility.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))

    await vi.waitFor(() => expect(registration.update).toHaveBeenCalledTimes(2))
    await aWhile()
    expect(registration.update).toHaveBeenCalledTimes(2)
  })

  it('leaves the first install alone', async () => {
    const { activate } = fakeServiceWorker({ installed: false })
    renderApp('/')

    await aWhile()

    expect(activate).not.toHaveBeenCalled()
  })
})
