import { act, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeWakeLock } from '../../test/fakeWakeLock.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'
import { storedSessions } from '../../test/storedSessions.ts'

// The clock of the timers only: Dexie and Testing Library keep their real timeouts.
beforeEach(() => vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] }))
afterEach(() => void Reflect.deleteProperty(navigator, 'wakeLock'))

const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000))
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const circle = (name: string) => screen.findByRole('button', { name })
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const hold = () => screen.queryByRole('dialog', { name: 'Hold timer' })
const shown = () => screen.getByRole('dialog', { name: 'Hold timer' }).textContent
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Seconds' })
const button = (name: string | RegExp) => screen.queryByRole('button', { name })
const focused = (name: string) =>
  waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name })))
/** What a screen reader is told by the Hold timer. */
const announced = () =>
  within(screen.getByRole('dialog', { name: 'Hold timer' })).getByRole('status').textContent

const fieldHolds = (value: string) => waitFor(() => expect(field().value).toBe(value))
const noOffer = () => waitFor(() => expect(button(/^Measured/)).toBeNull())

/** Starts a Session of 3 × 10 seconds, with a rest in seconds when given. */
async function start(user: UserEvent, rest?: string) {
  await startRoutine(user, 'Core')
  await addNewExercise(user, 'Plank', 'Seconds')
  if (rest) {
    await click(user, /^Plank/)
    const sheet = screen.getByRole('dialog', { name: 'Plank' })
    await user.type(within(sheet).getByRole('textbox', { name: 'Rest from' }), rest)
    await user.type(within(sheet).getByRole('textbox', { name: 'Rest to' }), rest)
    await click(user, 'Done')
  }
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Core' }))
  await heading('Plank')
}

/** Starts the Hold timer and stops it `seconds` after the 5 seconds to take position. */
async function holdFor(user: UserEvent, seconds: number) {
  await click(user, 'Start hold timer')
  await wait(5 + seconds)
  await click(user, 'Stop hold timer')
  await waitFor(() => expect(hold()).toBeNull())
}

describe('the Hold timer', () => {
  it('is offered for Hold time only, and the value can still be typed', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Pull day')
    await addNewExercise(user, 'Pull-up', 'Reps')
    await saveRoutine(user)
    await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
    await heading('Pull-up')

    expect(button('Start hold timer')).toBeNull()
  })

  it('logs a value that is typed by hand', async () => {
    const { user } = renderApp('/')
    await start(user)

    await user.clear(field())
    await user.type(field(), '25')
    await click(user, 'Log set')

    await circle('Set 1, 25 seconds')
  })

  it('gives 5 seconds to take position, then counts up', async () => {
    const { user } = renderApp('/')
    await start(user)
    await click(user, 'Start hold timer')

    expect(shown()).toContain('Get ready')
    expect(shown()).toContain('5')
    await wait(4)
    expect(shown()).toContain('Get ready')
    expect(shown()).toContain('1')

    await wait(1)
    expect(shown()).toContain('Hold')
    expect(shown()).toContain('0')
    expect(shown()).toContain('of 10 seconds')
    await wait(7)
    expect(shown()).toContain('7')
    expect(shown()).not.toContain('Target reached')
  })

  it('can be cancelled during those 5 seconds, which changes nothing', async () => {
    const { user } = renderApp('/')
    await start(user)
    await click(user, 'Start hold timer')
    await wait(4)

    await click(user, 'Cancel hold timer')

    await waitFor(() => expect(hold()).toBeNull())
    await fieldHolds('10')
    await focused('Start hold timer')
  })

  it('counts to the number on screen, which can be changed before the start', async () => {
    const { user } = renderApp('/')
    await start(user)
    await click(user, 'Increase seconds')
    await click(user, 'Start hold timer')
    await wait(5)

    expect(shown()).toContain('of 11 seconds')
  })

  it('does not start without a number to count to', async () => {
    const { user } = renderApp('/')
    await start(user)
    await user.clear(field())

    await click(user, 'Start hold timer')

    expect(hold()).toBeNull()
  })

  it('shows at the target that it is reached, and runs on', async () => {
    const { user } = renderApp('/')
    await start(user)
    await click(user, 'Start hold timer')
    await wait(14)
    expect(announced()).toBe('')

    await wait(1)
    expect(shown()).toContain('Target reached')
    expect(shown()).toContain('10 s')
    expect(announced()).toBe('Target reached')

    await wait(8)
    expect(shown()).toContain('18 s')
  })

  it('fills in the measured time when stopped before the target', async () => {
    const { user } = renderApp('/')
    await start(user)

    await holdFor(user, 7.9)

    await fieldHolds('7')
    await noOffer()
    await focused('Log set')
  })

  it('fills in 1 second when stopped at once', async () => {
    const { user } = renderApp('/')
    await start(user)

    await holdFor(user, 0)

    await fieldHolds('1')
  })

  it('fills in the target after it, and offers the measured time', async () => {
    const { user } = renderApp('/')
    await start(user)

    await holdFor(user, 14)

    await fieldHolds('10')
    await click(user, 'Measured 14 s')
    await fieldHolds('14')
    await noOffer()
    await focused('Log set')
    await click(user, 'Log set')
    await circle('Set 1, 14 seconds')
  })

  it('keeps the offer when a new start is cancelled', async () => {
    const { user } = renderApp('/')
    await start(user)
    await holdFor(user, 14)

    await click(user, 'Start hold timer')
    await click(user, 'Cancel hold timer')

    await focused('Start hold timer')
    await fieldHolds('10')
    expect(button('Measured 14 s')).not.toBeNull()
  })

  it('offers nothing when stopped right at the target, and drops an offer with the Set', async () => {
    const { user } = renderApp('/')
    await start(user)
    await holdFor(user, 10)
    await fieldHolds('10')
    await noOffer()

    await holdFor(user, 12)
    await click(user, 'Log set')
    await circle('Set 1, 10 seconds')

    await noOffer()
  })

  it('logs nothing until the check button is pressed', async () => {
    const { user } = renderApp('/')
    await start(user)
    const before = await storedSessions()

    await holdFor(user, 7)

    expect(await storedSessions()).toEqual(before)
    await circle('Set 1, empty')
  })

  it('is stopped by Escape too', async () => {
    const { user } = renderApp('/')
    await start(user)
    await click(user, 'Start hold timer')
    await wait(12)

    // What the browser does on Escape, which jsdom has not.
    act(() => screen.getByRole<HTMLDialogElement>('dialog', { name: 'Hold timer' }).close())

    await waitFor(() => expect(hold()).toBeNull())
    await fieldHolds('7')
  })

  it('ends a running rest once the hold itself begins', async () => {
    const { user } = renderApp('/')
    await start(user, '90')
    await click(user, 'Log set')
    await circle('Set 1, 10 seconds')
    const rest = () => screen.queryByRole('timer', { name: 'Rest timer' })
    expect(rest()).not.toBeNull()

    // Cancelled: the rest costs nothing.
    await click(user, 'Start hold timer')
    await wait(4)
    await click(user, 'Cancel hold timer')
    expect(rest()).not.toBeNull()
    await focused('Start hold timer')

    await click(user, 'Start hold timer')
    await wait(5)
    await waitFor(() => expect(rest()).toBeNull())
  })

  it('keeps the screen on while it runs', async () => {
    const { held } = fakeWakeLock()
    const { user } = renderApp('/')
    await start(user)
    expect(held.size).toBe(0)

    await click(user, 'Start hold timer')
    // Not Testing Library's: with a faked interval it only looks again when the page changes.
    await vi.waitFor(() => expect(held.size).toBe(1))
    await wait(30)
    expect(held.size).toBe(1)

    await click(user, 'Stop hold timer')
    await vi.waitFor(() => expect(held.size).toBe(0))
  })
})
