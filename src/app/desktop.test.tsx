import { act, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'

// The clock of the Rest timer only: Dexie and Testing Library keep their real timeouts.
beforeEach(() => vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] }))

const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000))
const desktop = () => renderApp('/', { desktop: true })
const nav = () => screen.getByRole('navigation', { name: 'Main' })
const links = () =>
  within(nav())
    .getAllByRole('link')
    .filter((link) => link.textContent !== 'Skip to content')
const current = () => links().find((link) => link.getAttribute('aria-current') === 'page')
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const card = () => within(nav()).queryByRole('link', { name: /^Pull day/ })

/** A Routine of one Exercise with this rest, and a Session of it on screen. */
async function start(user: UserEvent, rest?: [string, string]) {
  await startRoutine(user, 'Pull day')
  await addNewExercise(user, 'Pull-up', 'Reps')
  if (rest) {
    await user.click(screen.getByRole('button', { name: /^Pull-up/ }))
    const sheet = screen.getByRole('dialog', { name: 'Pull-up' })
    await user.type(within(sheet).getByRole('textbox', { name: 'Rest from' }), rest[0])
    await user.type(within(sheet).getByRole('textbox', { name: 'Rest to' }), rest[1])
    await user.click(within(sheet).getByRole('button', { name: 'Done' }))
  }
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
  await heading('Pull-up')
}

describe('the sidebar', () => {
  it('has a word for Home, History, Progress and Settings, and replaces the Settings button', async () => {
    desktop()
    await heading('Home')

    expect(links().map((link) => link.textContent)).toEqual([
      'Home',
      'History',
      'Progress',
      'Settings',
    ])
    expect(nav().textContent).toContain('TrueBeta')
    expect(screen.getAllByRole('link', { name: 'Settings' })).toHaveLength(1)
  })

  it('is not there on a phone, which has the tabs', async () => {
    renderApp('/')
    await heading('Home')

    expect(links()).toHaveLength(3)
    expect(screen.queryByRole('link', { name: 'Skip to content' })).toBeNull()
  })

  it('marks where the athlete is, also on a screen opened from a list', async () => {
    const { user } = desktop()
    await start(user)
    expect(current()?.textContent).toBe('Home')

    await user.click(screen.getByRole('button', { name: 'Log set' }))
    await screen.findByRole('button', { name: /^Set 1, / })
    await user.click(screen.getByRole('button', { name: 'All exercises' }))
    await user.click(screen.getByRole('link', { name: 'Finish' }))
    await screen.findByRole('textbox', { name: 'Note' })
    expect(current()?.textContent).toBe('History')

    await user.click(within(nav()).getByRole('link', { name: 'Progress' }))
    await user.click(await screen.findByRole('link', { name: /^Pull-up/ }))
    await screen.findByRole('heading', { level: 2, name: 'Pull-up' })
    expect(current()?.textContent).toBe('Progress')

    await user.click(within(nav()).getByRole('link', { name: 'Settings' }))
    await user.click(await screen.findByRole('link', { name: 'About this app' }))
    await heading('About this app')
    expect(current()?.textContent).toBe('Settings')

    await user.click(within(nav()).getByRole('link', { name: 'Home' }))
    await user.click(await screen.findByRole('link', { name: /^Pull day .*last done/ }))
    await heading('Edit routine')
    expect(current()?.textContent).toBe('Home')
  })
})

describe("today's Session card", () => {
  it('is left out without a Session started today', async () => {
    desktop()
    await heading('Home')

    expect(links()).toHaveLength(4)
  })

  it('leads to the Session from any screen, and replaces the Continue card on Home', async () => {
    const { user } = desktop()
    await start(user)
    // Nothing logged yet: no screen lists such a Session, so there is nothing to continue.
    expect(card()).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Log set' }))
    await waitFor(() => expect(card()?.textContent).toBe('Pull dayContinue'))

    await user.click(within(nav()).getByRole('link', { name: 'Home' }))
    await heading('Home')
    expect(screen.queryByRole('link', { name: 'Continue' })).toBeNull()

    await user.click(card()!)
    expect(await heading('Pull-up')).toBeDefined()
  })

  it('shows the time to the bound being counted to, then "You can go", then "Continue"', async () => {
    const { user } = desktop()
    await start(user, ['90', '120'])
    await user.click(screen.getByRole('button', { name: 'Log set' }))
    await waitFor(() => expect(card()?.textContent).toBe('Pull dayRest 1:30'))

    await user.click(within(nav()).getByRole('link', { name: 'History' }))
    await heading('History')
    await wait(89)
    expect(card()?.textContent).toBe('Pull dayRest 0:01')

    await wait(1)
    expect(card()?.textContent).toBe('Pull dayRest 0:30 · You can go')

    await wait(30)
    expect(card()?.textContent).toBe('Pull dayContinue')
  })
})

describe('the skip link', () => {
  it('comes before the sidebar items and moves the focus to the content', async () => {
    const { user } = desktop()
    await heading('Home')

    await user.tab()
    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(document.activeElement).toBe(skip)
    await user.keyboard('{Enter}')

    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(window.location.hash).toBe('')
  })
})

describe('the first visit on an iOS device', () => {
  it('has no sidebar, however wide the window', async () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Version/18.0 Safari/605.1.15',
      maxTouchPoints: 5,
    })
    const { user } = desktop()
    await heading('Install the app')

    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Skip to content' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Continue without installing' }))

    expect(nav()).toBeDefined()
  })
})

describe('crossing 1024 px', () => {
  it('keeps the screen and what was typed, and swaps the tabs for the sidebar', async () => {
    const { user, resize } = desktop()
    await startRoutine(user, 'Pull d')
    const name = screen.getByRole('textbox', { name: 'Name' })

    resize(false)
    expect(links()).toHaveLength(3)
    resize(true)
    expect(links()).toHaveLength(4)

    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(name)
    expect((name as HTMLInputElement).value).toBe('Pull d')
  })
})
