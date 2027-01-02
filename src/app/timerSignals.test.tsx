import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteSession } from '../data/sessions.ts'
import { fakeSignals } from '../test/fakeSignals.ts'
import { fakeWakeLock } from '../test/fakeWakeLock.ts'
import { renderApp } from '../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'
import { setVisibility } from '../test/setVisibility.ts'
import { storedSessions } from '../test/storedSessions.ts'

// The signals come from timeouts, so all timers are faked. They also move with the real time, so
// that Dexie and Testing Library go on.
beforeEach(() =>
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  }),
)
afterEach(() => void Reflect.deleteProperty(navigator, 'vibrate'))

const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const circle = (name: string) => screen.findByRole('button', { name })
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const timer = () => screen.queryByRole('timer', { name: 'Rest timer' })

/** The app with a Session of 3 sets, rest in seconds when given. The switch is on unless `off`. */
async function start(
  rest?: [string, string],
  { measure = 'Reps', off = false }: { measure?: 'Reps' | 'Seconds'; off?: boolean } = {},
) {
  const fake = fakeSignals()
  const app = renderApp('/settings')
  const { user } = app
  if (!off) await user.click(screen.getByRole('switch', { name: 'Timer signals' }))
  await user.click(screen.getByRole('link', { name: 'Home' }))
  await heading('Home')
  await startRoutine(user, 'Core')
  await addNewExercise(user, 'Plank', measure)
  if (rest) {
    await click(user, /^Plank/)
    const sheet = screen.getByRole('dialog', { name: 'Plank' })
    await user.type(within(sheet).getByRole('textbox', { name: 'Rest from' }), rest[0])
    await user.type(within(sheet).getByRole('textbox', { name: 'Rest to' }), rest[1])
    await click(user, 'Done')
  }
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Core' }))
  await heading('Plank')
  // Without the one that turning the switch on gave.
  const before = off ? 0 : 1
  return {
    ...app,
    fake,
    /** What was asked for since, by sound and by vibration, which must agree. */
    signals: () => {
      expect(fake.sounded()).toEqual(fake.vibrated())
      return fake.vibrated().slice(before)
    },
  }
}

/**
 * Logs the first Set and waits until the app keeps the screen on for the rest. Only then are its
 * signals set, and a jump of the clock before that would pass them by.
 */
async function log(user: UserEvent) {
  const { held } = fakeWakeLock()
  await click(user, 'Log set')
  await waitFor(() => expect(held.size).toBe(1))
  return held
}

describe('the signals of the Rest timer', () => {
  it('give "go" at the minimum and "finished" at the maximum, once', async () => {
    const { user, signals } = await start(['90', '120'])
    await log(user)

    await wait(85)
    expect(signals()).toEqual([])
    await wait(6)
    expect(signals()).toEqual(['go'])
    await wait(30)
    expect(signals()).toEqual(['go', 'finished'])
    await wait(600)
    expect(signals()).toEqual(['go', 'finished'])
  })

  it('give "finished" only for a single rest value', async () => {
    const { user, signals } = await start(['90', '90'])
    await log(user)

    await wait(100)

    expect(signals()).toEqual(['finished'])
  })

  it('give no "go" for a range that starts at 0', async () => {
    const { user, signals } = await start(['0', '60'])
    await log(user)

    await wait(30)
    expect(signals()).toEqual([])
    await wait(40)
    expect(signals()).toEqual(['finished'])
  })

  it('come on another screen too', async () => {
    const { user, signals } = await start(['90', '120'])
    await log(user)
    await user.click(screen.getByRole('link', { name: 'Home' }))
    await heading('Home')

    await wait(130)

    expect(signals()).toEqual(['go', 'finished'])
  })

  it('do not come for a Session that was deleted', async () => {
    const { user, signals } = await start(['90', '120'])
    const held = await log(user)
    const [session] = await storedSessions()
    await act(() => deleteSession(session!.id))
    // Before the jump of the clock, the app has to have seen that the Session is gone.
    await waitFor(() => expect(held.size).toBe(0))
    await user.click(screen.getByRole('link', { name: 'Home' }))
    await heading('Home')

    await wait(130)

    expect(signals()).toEqual([])
  })

  it.each([
    ['Skip rest', (user: UserEvent) => click(user, 'Skip rest')],
    [
      'taking back the Set',
      async (user: UserEvent) => {
        await click(user, /^Set 1,/)
        await click(user, 'Take back set 1')
      },
    ],
  ])('do not come after %s', async (_, stop) => {
    const { user, signals } = await start(['90', '120'])
    await log(user)

    await stop(user)
    await waitFor(() => expect(timer()).toBeNull())
    await wait(130)

    expect(signals()).toEqual([])
  })

  it('do not come on a tap on Close', async () => {
    const { user, signals } = await start(['90', '90'])
    await log(user)
    await wait(95)

    await click(user, 'Close rest timer')
    await waitFor(() => expect(timer()).toBeNull())
    await wait(5)

    expect(signals()).toEqual(['finished'])
  })

  it('do not come for logging a Set', async () => {
    const { user, signals } = await start(['90', '120'])
    await log(user)
    await wait(20)
    await click(user, 'Log set')
    await circle('Set 2, 5 reps')

    await wait(75)

    // Counted from the second Set on.
    expect(signals()).toEqual([])
  })

  it('come neither while the app is hidden nor on coming back', async () => {
    const { user, signals } = await start(['90', '120'])
    await log(user)
    await setVisibility('hidden')
    await wait(95)
    expect(signals()).toEqual([])

    await setVisibility('visible')
    await wait(1)
    expect(signals()).toEqual([])

    // The maximum is still to come.
    await wait(30)
    expect(signals()).toEqual(['finished'])
  })

  it('come not at all when more than a second late', async () => {
    const { user, signals } = await start(['90', '90'])
    await log(user)

    // A browser that held the timeout back.
    act(() => void vi.setSystemTime(Date.now() + 3000))
    await wait(90)

    expect(signals()).toEqual([])
  })

  it('give no sound when the audio wakes too late for it', async () => {
    const { user, fake } = await start(['90', '90'])
    await log(user)
    await wait(80)
    const context = fake.contexts.at(-1)!
    const resume = context.resume
    context.resume = () => new Promise<void>((done) => void setTimeout(done, 900)).then(resume)

    // The timeout comes 0.5 seconds late, and the audio 0.9 seconds after that.
    act(() => void vi.setSystemTime(Date.now() + 500))
    await wait(15)

    expect(fake.sounded()).toEqual(['finished'])
  })

  it('do not come after a reload for a moment that has passed', async () => {
    const { user, signals, unmount } = await start(['90', '120'])
    const held = await log(user)
    unmount()
    act(() => void vi.setSystemTime(Date.now() + 100_000))
    renderApp('/')
    await heading('Home')
    await waitFor(() => expect(held.size).toBe(1))
    // Prepares the audio, as any tap does.
    fireEvent.pointerUp(document.body)

    await wait(1)
    expect(signals()).toEqual([])
    await wait(30)
    expect(signals()).toEqual(['finished'])
  })

  it('do not come with the switch off, and the timer works as before', async () => {
    const { user, fake } = await start(['90', '120'], { off: true })
    await log(user)

    await wait(130)

    expect(fake.sounded()).toEqual([])
    expect(fake.vibrate).not.toHaveBeenCalled()
    expect(timer()!.textContent).toContain('Rest done')
    await waitFor(() =>
      expect(screen.queryAllByRole('status').map((each) => each.textContent)).toContain(
        'Rest done',
      ),
    )
  })
})

describe('the signals of the Hold timer', () => {
  const hold = (rest?: [string, string]) => start(rest, { measure: 'Seconds' })
  const stopped = () =>
    waitFor(() => expect(screen.queryByRole('dialog', { name: 'Hold timer' })).toBeNull())

  it('give "go" after the 5 seconds and "finished" at the target, once', async () => {
    const { user, signals } = await hold()
    await click(user, 'Start hold timer')

    await wait(3)
    expect(signals()).toEqual([])
    await wait(3)
    expect(signals()).toEqual(['go'])
    await wait(10)
    expect(signals()).toEqual(['go', 'finished'])
    await wait(60)
    expect(signals()).toEqual(['go', 'finished'])
  })

  it('give nothing when cancelled or stopped', async () => {
    const { user, signals } = await hold()
    await click(user, 'Start hold timer')
    await wait(3)
    await click(user, 'Cancel hold timer')
    await stopped()
    await wait(30)
    expect(signals()).toEqual([])

    await click(user, 'Start hold timer')
    await wait(8)
    await click(user, 'Stop hold timer')
    await stopped()
    await wait(30)
    expect(signals()).toEqual(['go'])
  })

  it('give nothing more when stopped after the target', async () => {
    const { user, signals } = await hold()
    await click(user, 'Start hold timer')
    await wait(18)
    await click(user, 'Stop hold timer')
    await stopped()
    await wait(30)

    expect(signals()).toEqual(['go', 'finished'])
  })

  it('come neither while the app is hidden nor on coming back', async () => {
    const { user, signals } = await hold()
    await click(user, 'Start hold timer')
    await setVisibility('hidden')
    await wait(8)

    await setVisibility('visible')
    await wait(1)
    expect(signals()).toEqual([])
    // The target is still to come.
    await wait(10)
    expect(signals()).toEqual(['finished'])
  })

  it('leave the timer as it is in a browser without sound', async () => {
    const { user, fake } = await hold()
    fake.contexts.at(-1)!.resume = () => Promise.reject(new Error('not allowed'))
    await click(user, 'Start hold timer')

    await wait(16)

    expect(screen.getByRole('dialog', { name: 'Hold timer' }).textContent).toContain(
      'Target reached',
    )
  })

  it('keep a running rest quiet during the 5 seconds', async () => {
    const { user, signals } = await hold(['30', '30'])
    await click(user, 'Log set')
    await waitFor(() => expect(timer()).not.toBeNull())
    await wait(27)

    await click(user, 'Start hold timer')
    await wait(4)
    expect(signals()).toEqual([])

    await click(user, 'Cancel hold timer')
    await stopped()
    await wait(30)
    expect(signals()).toEqual([])
  })
})
