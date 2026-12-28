import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'

const timerSignals = () => screen.getByRole<HTMLInputElement>('switch', { name: 'Timer signals' })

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
