import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { timerSignal } from '../../data/timerSignals.ts'
import { fakeSignals } from '../../test/fakeSignals.ts'
import { renderApp } from '../../test/renderApp.tsx'

const timerSignals = () => screen.getByRole<HTMLInputElement>('switch', { name: 'Timer signals' })

/** Time for a signal that was asked for to come, or for the audio to fall asleep. */
const pass = (milliseconds = 0) => act(() => vi.advanceTimersByTimeAsync(milliseconds))

describe('the Timer signals', () => {
  afterEach(() => void Reflect.deleteProperty(navigator, 'vibrate'))

  /** The app at Settings, with the switch turned on by a tap. */
  async function turnedOn() {
    const fake = fakeSignals()
    vi.useFakeTimers()
    const app = renderApp('/settings')
    fireEvent.click(timerSignals())
    await pass()
    return { ...app, fake }
  }

  const ask = async (signal: 'go' | 'finished') => {
    timerSignal(signal)
    await pass()
  }

  it('give "finished" once when the switch is turned on, and nothing when turned off', async () => {
    const { fake } = await turnedOn()

    expect(fake.sounded()).toEqual(['finished'])
    expect(fake.vibrated()).toEqual(['finished'])

    fireEvent.click(timerSignals())
    await pass(5000)

    expect(fake.sounded()).toEqual(['finished'])
    expect(fake.vibrated()).toEqual(['finished'])
  })

  it('give "go" and "finished" when asked', async () => {
    const { fake } = await turnedOn()

    await ask('go')
    await ask('finished')

    expect(fake.sounded()).toEqual(['finished', 'go', 'finished'])
    expect(fake.vibrated()).toEqual(['finished', 'go', 'finished'])
  })

  it('give nothing while the switch is off', async () => {
    const fake = fakeSignals()
    vi.useFakeTimers()
    renderApp('/settings')
    fireEvent.pointerUp(document.body)

    await ask('go')
    await ask('finished')

    expect(fake.contexts).toEqual([])
    expect(fake.vibrate).not.toHaveBeenCalled()
  })

  it('let the audio sleep between signals, and wake it for the next one', async () => {
    const { fake } = await turnedOn()
    const [context] = fake.contexts
    expect(context!.state).toBe('running')

    await pass(5000)
    expect(context!.state).toBe('suspended')

    await ask('go')
    expect(context!.state).toBe('running')
    await pass(5000)
    expect(context!.state).toBe('suspended')
    expect(fake.contexts).toHaveLength(1)
  })

  it.each([
    ['tap', () => fireEvent.pointerUp(document.body)],
    ['key', () => fireEvent.keyDown(document.body, { key: 'Enter' })],
  ])('sound after a reload only once there was a %s', async (_, prepare) => {
    const { fake, unmount } = await turnedOn()
    unmount()
    renderApp('/')

    await ask('go')
    expect(fake.sounded()).toEqual(['finished'])

    prepare()
    await pass(5000)
    expect(fake.contexts.at(-1)!.state).toBe('suspended')
    await ask('go')
    expect(fake.sounded()).toEqual(['finished', 'go'])
  })

  it('never sound late, when the browser does not wake the audio', async () => {
    const { fake } = await turnedOn()
    const [context] = fake.contexts
    await pass(5000)
    let answer = () => {}
    const resume = context!.resume
    context!.resume = () => new Promise<void>((resolve) => void (answer = resolve)).then(resume)

    await ask('go')
    await pass(2000)
    answer()
    await pass()

    expect(fake.sounded()).toEqual(['finished'])
    await pass(1000)
    expect(context!.state).toBe('suspended')
  })

  it.each([
    ['has neither sound nor vibration', () => {}],
    [
      'fails at both',
      () => {
        vi.stubGlobal(
          'AudioContext',
          class {
            constructor() {
              throw new Error('no audio')
            }
          },
        )
        Object.defineProperty(navigator, 'vibrate', {
          configurable: true,
          value: () => {
            throw new Error('no vibration')
          },
        })
      },
    ],
    [
      'refuses to wake the audio',
      () => {
        vi.stubGlobal(
          'AudioContext',
          class {
            resume = () => Promise.reject(new Error('not allowed'))
            close = () => Promise.reject(new Error('closed'))
          },
        )
      },
    ],
  ])('break nothing in a browser that %s', async (_, browser) => {
    browser()
    const { user } = renderApp('/settings')

    await user.click(timerSignals())
    timerSignal('go')

    expect(timerSignals().checked).toBe(true)
  })
})

// Last in the file: its last test leaves a choice behind.
describe('the switch for the Timer signals', () => {
  it('says what it does, and is off at first', () => {
    renderApp('/settings')

    expect(timerSignals().checked).toBe(false)
    expect(
      screen.getByRole('switch', {
        description: 'A sound when a rest or hold is over. Also vibrates in some browsers.',
      }),
    ).toBe(timerSignals())
  })

  it('turns on and off by mouse, on the control or on its words', async () => {
    const { user } = renderApp('/settings')

    await user.click(timerSignals())
    expect(timerSignals().checked).toBe(true)

    await user.click(screen.getByText('Timer signals'))
    expect(timerSignals().checked).toBe(false)
  })

  it('turns on by touch', async () => {
    const { user } = renderApp('/settings')

    await user.pointer({ keys: '[TouchA]', target: timerSignals() })

    expect(timerSignals().checked).toBe(true)
  })

  it('turns on and off by keyboard', async () => {
    const { user } = renderApp('/settings')

    timerSignals().focus()
    await user.keyboard(' ')
    expect(timerSignals().checked).toBe(true)

    await user.keyboard(' ')
    expect(timerSignals().checked).toBe(false)
  })

  it('is kept for the next time', async () => {
    const { user, unmount } = renderApp('/settings')
    await user.click(timerSignals())
    unmount()

    renderApp('/settings')

    expect(timerSignals().checked).toBe(true)
  })

  it('is not in the Export file', async () => {
    const saved: Blob[] = []
    // jsdom cannot download.
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => `blob:${saved.push(blob)}`,
      revokeObjectURL: () => {},
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { user } = renderApp('/settings')

    await user.click(timerSignals())
    await user.click(screen.getByRole('button', { name: 'Save backup' }))
    await waitFor(() => expect(saved).toHaveLength(1))

    expect(await saved[0]!.text()).not.toMatch(/signal/i)
  })

  // Last: what web storage would not take is kept for as long as the app's modules live.
  it('holds for this visit when the browser has no web storage', async () => {
    for (const method of ['getItem', 'setItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error('no storage')
      })
    }
    const { user, unmount } = renderApp('/settings')

    await user.click(timerSignals())
    expect(timerSignals().checked).toBe(true)
    unmount()

    renderApp('/settings')
    expect(timerSignals().checked).toBe(true)
  })
})
