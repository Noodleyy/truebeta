import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'
import { storedSessions } from '../../test/storedSessions.ts'

// The clock of the timer only: Dexie and Testing Library keep their real timeouts.
beforeEach(() => vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] }))

const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000))
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const circle = (name: string) => screen.findByRole('button', { name })
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const timer = () => screen.queryByRole('timer', { name: 'Rest timer' })
const shown = () => screen.getByRole('timer', { name: 'Rest timer' }).textContent
/** What a screen reader is told. */
const announced = () => screen.queryAllByRole('status').map((each) => each.textContent)

async function addExercise(user: UserEvent, name: string, rest: [string, string] | undefined) {
  await addNewExercise(user, name, 'Reps')
  if (!rest) return
  await click(user, new RegExp(`^${name}`))
  const sheet = screen.getByRole('dialog', { name })
  await user.type(within(sheet).getByRole('textbox', { name: 'Rest from' }), rest[0])
  await user.type(within(sheet).getByRole('textbox', { name: 'Rest to' }), rest[1])
  await click(user, 'Done')
}

/** Starts a Session of 3 × 5 per Exercise, each with its rest in seconds. */
async function start(user: UserEvent, ...exercises: [string, [string, string]?][]) {
  await startRoutine(user, 'Pull day')
  for (const [name, rest] of exercises) await addExercise(user, name, rest)
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
  await heading(exercises[0]![0])
}

/** Logs the empty Set on screen and waits for its circle. */
async function log(user: UserEvent, set: number) {
  await click(user, 'Log set')
  await circle(`Set ${set}, 5 reps`)
}

describe('the Rest timer', () => {
  it('counts to the lower end, runs on to the upper end and ends with "Rest done"', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '120']])
    expect(timer()).toBeNull()

    await log(user, 1)

    expect(shown()).toContain('1:30')
    expect(shown()).toContain('min 1:30')
    expect(shown()).toContain('max 2:00')
    await wait(89)
    expect(shown()).toContain('0:01')
    expect(shown()).not.toContain('You can go')
    expect(announced()).not.toContain('Rest done')

    await wait(1)
    expect(shown()).toContain('You can go')
    expect(shown()).toContain('0:30')

    await wait(30)
    expect(shown()).toContain('Rest done')
    await waitFor(() => expect(announced()).toContain('Rest done'))
    await wait(600)
    expect(shown()).toContain('Rest done')

    await click(user, 'Close rest timer')
    expect(timer()).toBeNull()
  })

  it('says that the rest is over on another screen too', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)
    await user.click(screen.getByRole('link', { name: 'Home' }))
    await heading('Home')

    await wait(90)

    await waitFor(() => expect(announced()).toContain('Rest done'))
  })

  it('ends at a single rest value', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)

    expect(shown()).toContain('rest 1:30')
    await wait(90)

    expect(shown()).toContain('Rest done')
    expect(shown()).not.toContain('You can go')
  })

  it('can be skipped, and starts again with the next Set', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '120']])
    await log(user, 1)
    await wait(20)

    await log(user, 2)
    await waitFor(() => expect(shown()).toContain('1:30'))

    await click(user, 'Skip rest')
    await waitFor(() => expect(timer()).toBeNull())
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Log set' })),
    )
  })

  it('hides Added weight and Note while it shows', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)

    expect(screen.queryByRole('button', { name: /^Added weight/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Exercise note/ })).toBeNull()
    await click(user, 'Skip rest')
    expect(screen.getByRole('button', { name: /^Added weight/ })).toBeDefined()
    expect(screen.getByRole('button', { name: /^Exercise note/ })).toBeDefined()
  })

  it('is not started or changed by correcting a Set', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)
    await click(user, 'Skip rest')
    await click(user, 'Set 1, 5 reps')
    await click(user, 'Increase reps')
    await click(user, 'Log set')
    await circle('Set 1, 6 reps')
    expect(timer()).toBeNull()

    await click(user, 'Log set')
    await circle('Set 2, 5 reps')
    await wait(30)
    await click(user, 'Set 1, 6 reps')
    await click(user, 'Increase reps')
    await click(user, 'Log set')
    await circle('Set 1, 7 reps')

    expect(shown()).toContain('1:00')
  })

  it('is stopped by a Set without a rest, and takes the rest of the Set just logged', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']], ['Row'])
    await log(user, 1)
    await log(user, 2)
    await click(user, 'Log set')

    // On the next Exercise, still the rest of the Pull-up.
    await heading('Row')
    expect(shown()).toContain('1:30')
    await log(user, 1)

    await waitFor(() => expect(timer()).toBeNull())
  })

  it('is not started by the last Set of the Session', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)
    await log(user, 2)
    await click(user, 'Log set')
    await screen.findByRole('textbox', { name: 'Note' })

    await user.click(screen.getByRole('link', { name: 'Edit session' }))

    await heading('Pull-up')
    await circle('Set 3, 5 reps')
    expect(timer()).toBeNull()
  })

  it('stops when its Set is taken back, and comes back with Undo', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)
    await log(user, 2)

    await click(user, 'Set 1, 5 reps')
    await click(user, 'Take back set 1')
    await circle('Set 1, empty')
    // Set 1 did not start the running rest.
    expect(shown()).toContain('1:30')

    await click(user, 'Set 2, 5 reps')
    await click(user, 'Take back set 2')
    await circle('Set 2, empty')
    await waitFor(() => expect(timer()).toBeNull())

    await wait(10)
    await click(user, 'Undo')
    await circle('Set 2, 5 reps')
    expect(shown()).toContain('1:20')
  })

  it('is right after another screen and after a reload, and shows only here', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)

    await user.click(screen.getByRole('link', { name: 'Home' }))
    await heading('Home')
    expect(timer()).toBeNull()
    await wait(30)
    await user.click(await screen.findByRole('link', { name: 'Continue' }))
    await heading('Pull-up')
    await waitFor(() => expect(shown()).toContain('1:00'))

    const path = window.location.pathname
    cleanup()
    vi.setSystemTime(Date.now() + 15_000)
    renderApp(path)

    await heading('Pull-up')
    await waitFor(() => expect(shown()).toContain('0:45'))
  })

  it('writes nothing to the database', async () => {
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '120']])
    await log(user, 1)
    const before = await storedSessions()

    await wait(120)
    await click(user, 'Close rest timer')

    expect(await storedSessions()).toEqual(before)
  })
})

describe('the screen', () => {
  /** A browser that hands out wake locks and releases them when the app is hidden. */
  function fakeWakeLock() {
    class Lock extends EventTarget {
      released = false
      release() {
        this.released = true
        held.delete(this)
        this.dispatchEvent(new Event('release'))
        return Promise.resolve()
      }
    }
    const held = new Set<Lock>()
    const request = vi.fn(() => {
      const lock = new Lock()
      held.add(lock)
      return Promise.resolve(lock)
    })
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
    const setVisibility = async (state: DocumentVisibilityState) => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
      if (state === 'hidden') for (const lock of [...held]) await lock.release()
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
        await Promise.resolve()
      })
    }
    return { held, request, setVisibility }
  }

  afterEach(() => void Reflect.deleteProperty(navigator, 'wakeLock'))

  it('is not kept on for a Session that was deleted', async () => {
    const { held } = fakeWakeLock()
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)
    // Not Testing Library's: with a faked interval it only looks again when the page changes.
    await vi.waitFor(() => expect(held.size).toBe(1))

    await click(user, 'All exercises')
    await user.click(screen.getByRole('link', { name: 'Finish' }))
    await user.click(await screen.findByRole('button', { name: 'Delete session' }))

    await heading('History')
    await vi.waitFor(() => expect(held.size).toBe(0))
  })

  it('is kept on only while a timer runs, also after coming back to the app', async () => {
    const { held, setVisibility } = fakeWakeLock()
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    expect(held.size).toBe(0)

    await log(user, 1)
    await vi.waitFor(() => expect(held.size).toBe(1))

    await setVisibility('hidden')
    expect(held.size).toBe(0)
    await setVisibility('visible')
    await vi.waitFor(() => expect(held.size).toBe(1))

    // It keeps running on other screens.
    await user.click(screen.getByRole('link', { name: 'Home' }))
    await heading('Home')
    expect(held.size).toBe(1)

    await wait(90)
    await vi.waitFor(() => expect(held.size).toBe(0))
  })

  it('is asked for again when the browser drops it while the app is showing', async () => {
    const { held, request } = fakeWakeLock()
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])
    await log(user, 1)
    await vi.waitFor(() => expect(held.size).toBe(1))

    // Such as for a low battery.
    await act(() => [...held][0]!.release())
    await vi.waitFor(() => expect(held.size).toBe(1))
    expect(request).toHaveBeenCalledTimes(2)

    // Refused the next time: asked once, not over and over.
    request.mockRejectedValue(new DOMException('Low battery', 'NotAllowedError'))
    await act(() => [...held][0]!.release())
    await wait(30)
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('may be refused: the timer works all the same', async () => {
    const { request } = fakeWakeLock()
    request.mockRejectedValue(new DOMException('Low battery', 'NotAllowedError'))
    const { user } = renderApp('/')
    await start(user, ['Pull-up', ['90', '90']])

    await log(user, 1)
    await wait(30)

    expect(request).toHaveBeenCalled()
    expect(shown()).toContain('1:00')
  })
})
