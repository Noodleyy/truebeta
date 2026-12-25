import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const agents = {
  chrome: 'Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0 Mobile Safari/537.36',
  firefoxAndroid: 'Mozilla/5.0 (Android 16; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0',
  firefoxDesktop: 'Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0',
  iPhone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1',
  // Since iPadOS 13 an iPad says it is a Mac.
  iPad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15',
}

/** The browser an athlete uses, which jsdom is not. */
function fakeBrowser({ userAgent = agents.chrome, installed = false, touchPoints = 0 } = {}) {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: touchPoints })
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: installed && query === '(display-mode: standalone)',
  }))
}

/** What Chrome and Edge send once the app can be installed. */
function offerInstall(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const prompt = vi.fn(() => Promise.resolve({ outcome }))
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt })
  act(() => void window.dispatchEvent(event))
  return { event, prompt }
}

/** A Session with one logged Set, and back on Home. */
async function finishASession() {
  const app = renderApp('/')
  await startRoutine(app.user, 'Core')
  await addNewExercise(app.user, 'Plank', 'Reps')
  await saveRoutine(app.user)
  await app.user.click(await screen.findByRole('button', { name: 'Start Core' }))
  await app.user.click(await screen.findByRole('button', { name: 'Log set' }))
  await app.user.click(await screen.findByRole('button', { name: 'All exercises' }))
  await app.user.click(await screen.findByRole('link', { name: 'Finish' }))
  await app.user.click(await screen.findByRole('link', { name: 'Done' }))
  await screen.findByRole('heading', { level: 1, name: 'Home' })
  return app
}

const installButton = () => screen.queryByRole('button', { name: 'Install app' })

afterEach(() => {
  // What the browser offered is gone once the app is installed.
  act(() => void window.dispatchEvent(new Event('appinstalled')))
  vi.unstubAllGlobals()
})

describe('the install card', () => {
  it('waits for the Session to be finished, not just for something logged', async () => {
    fakeBrowser()
    const { user } = renderApp('/')
    offerInstall()
    await startRoutine(user, 'Core')
    await addNewExercise(user, 'Plank', 'Reps')
    await saveRoutine(user)
    await user.click(await screen.findByRole('button', { name: 'Start Core' }))
    await user.click(await screen.findByRole('button', { name: 'Log set' }))

    await user.click(screen.getByRole('link', { name: 'Home' }))

    await screen.findByRole('link', { name: /^Core .+, last done$/ })
    expect(installButton()).toBeNull()
  })

  it('appears on Home after the first finished Session, and starts the install dialog', async () => {
    fakeBrowser()
    const first = renderApp('/')
    const { event, prompt } = offerInstall()
    await screen.findByRole('link', { name: 'New routine' })
    expect(installButton()).toBeNull()
    // The browser's own banner stays away.
    expect(event.defaultPrevented).toBe(true)
    first.unmount()

    const { user } = await finishASession()
    await user.click(await screen.findByRole('button', { name: 'Install app' }))

    expect(prompt).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(installButton()).toBeNull())
  })
})

describe('a dismissed install card', () => {
  it('never comes back, while Settings still installs', async () => {
    fakeBrowser()
    const first = await finishASession()
    offerInstall()
    await first.user.click(await screen.findByRole('button', { name: 'Dismiss' }))

    await waitFor(() => expect(installButton()).toBeNull())
    // The card is gone with its button, so the focus moves to what took its place.
    const answer = await screen.findByText(/still install it from settings/i)
    await waitFor(() => expect(document.activeElement).toBe(answer))
    first.unmount()

    const { user } = renderApp('/')
    const { prompt } = offerInstall()
    await screen.findByRole('link', { name: /^Core .+, last done$/ })
    expect(installButton()).toBeNull()

    await user.click(screen.getByRole('link', { name: 'Settings' }))
    await user.click(await screen.findByRole('button', { name: 'Install app' }))

    expect(prompt).toHaveBeenCalledTimes(1)
    const said = await screen.findByText(/being installed/i)
    await waitFor(() => expect(document.activeElement).toBe(said))
    await waitFor(() => expect(installButton()).toBeNull())
  })

  it('says so when the install dialog is closed without installing', async () => {
    fakeBrowser()
    const { user } = renderApp('/settings')
    offerInstall('dismissed')

    await user.click(await screen.findByRole('button', { name: 'Install app' }))

    const said = await screen.findByText(/not installed/i)
    await waitFor(() => expect(document.activeElement).toBe(said))
  })
})

describe('Firefox for Android', () => {
  const guide = () => screen.getByRole('dialog', { name: 'Install the app' })
  const steps = () => within(guide()).getAllByRole('listitem')

  it('opens a picture guide from the card, and from Settings after that', async () => {
    fakeBrowser({ userAgent: agents.firefoxAndroid })
    const { user } = await finishASession()

    await user.click(await screen.findByRole('button', { name: 'Install app' }))
    await screen.findByRole('dialog', { name: 'Install the app' })
    expect(steps().map((step) => step.textContent)).toEqual([
      'Open the menu of Firefox',
      'Tap “Add to Home screen”',
    ])
    await user.click(within(guide()).getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    await waitFor(() => expect(installButton()).toBeNull())

    await user.click(screen.getByRole('link', { name: 'Settings' }))
    await user.click(await screen.findByRole('button', { name: 'Install app' }))
    await screen.findByRole('dialog', { name: 'Install the app' })
    expect(steps()).toHaveLength(2)
  })
})

describe.each([
  ['an iPhone', { userAgent: agents.iPhone, touchPoints: 5 }],
  ['an iPad', { userAgent: agents.iPad, touchPoints: 5 }],
])('%s', (_, device) => {
  const home = () => screen.queryByRole('heading', { level: 1, name: 'Home' })

  it('shows the install steps and the reason first, and goes on without installing', async () => {
    fakeBrowser(device)
    const first = renderApp('/')

    screen.getByRole('heading', { level: 1, name: 'Install the app' })
    expect(screen.getAllByRole('listitem').map((step) => step.textContent)).toEqual([
      'Tap the Share button',
      'Tap “Add to Home Screen”',
      'Open the app from your Home Screen',
    ])
    expect(screen.getByText(/after 7 days without use/i)).toBeDefined()
    expect(screen.getByText(/does not move to the installed app/i)).toBeDefined()
    // Nothing to enter data with.
    expect(screen.queryByRole('link')).toBeNull()

    await first.user.click(screen.getByRole('button', { name: 'Continue without installing' }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Home' })
    await waitFor(() => expect(document.activeElement).toBe(heading))
    first.unmount()

    renderApp('/')
    expect(home()).not.toBeNull()
  })

  it('has the steps in Settings after that, and no card', async () => {
    fakeBrowser(device)
    const app = renderApp('/')
    await app.user.click(screen.getByRole('button', { name: 'Continue without installing' }))
    app.unmount()

    const { user } = await finishASession()
    expect(installButton()).toBeNull()

    await user.click(screen.getByRole('link', { name: 'Settings' }))
    await user.click(await screen.findByRole('button', { name: 'Install app' }))
    const guide = await screen.findByRole('dialog', { name: 'Install the app' })
    expect(within(guide).getAllByRole('listitem')).toHaveLength(3)
    expect(within(guide).getByText(/after 7 days without use/i)).toBeDefined()
  })

  it('shows nothing once installed', async () => {
    fakeBrowser({ ...device, installed: true })
    renderApp('/settings')

    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    expect(installButton()).toBeNull()
  })
})

describe.each([
  ['desktop Firefox', { userAgent: agents.firefoxDesktop }],
  // A Mac has no touch screen, which tells it apart from an iPad.
  ['Safari on a Mac', { userAgent: agents.iPad }],
  ['the installed app on Android', { userAgent: agents.firefoxAndroid, installed: true }],
])('%s', (_, browser) => {
  it('shows nothing about installing', async () => {
    fakeBrowser(browser)
    const { user } = await finishASession()
    expect(installButton()).toBeNull()

    await user.click(screen.getByRole('link', { name: 'Settings' }))
    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    expect(installButton()).toBeNull()
  })
})

describe('the installed app in Chrome', () => {
  it('shows nothing, also when the browser still offers installing', async () => {
    fakeBrowser({ installed: true })
    renderApp('/settings')
    offerInstall()

    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    expect(installButton()).toBeNull()
  })
})
