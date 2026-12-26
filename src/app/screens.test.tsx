import { screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const follow = async (user: UserEvent, name: string) =>
  user.click(await screen.findByRole('link', { name }))
/** How far into the history the current screen stands. */
const depth = () => (window.history.state as { idx: number }).idx

async function toAbout(user: UserEvent) {
  await follow(user, 'Settings')
  await heading('Settings')
  await follow(user, 'About this app')
  await heading('About this app')
}

describe("the app's Back button", () => {
  it('goes back in the history when the previous screen is the one it leads to', async () => {
    const { user } = renderApp('/')
    await toAbout(user)

    await follow(user, 'Back')
    await heading('Settings')
    expect(depth()).toBe(1)

    await follow(user, 'Back')
    await heading('Home')
    expect(depth()).toBe(0)
  })

  it('leads to its usual screen when there is no screen before it, as after a reload', async () => {
    const { user } = renderApp('/settings/about')
    await heading('About this app')

    await follow(user, 'Back')

    await heading('Settings')
    expect(depth()).toBe(1)
  })

  it('leads to its usual screen when the previous screen is another one', async () => {
    const { user } = renderApp('/history')
    await follow(user, 'Home')
    await follow(user, 'Settings')
    await follow(user, 'History')
    await follow(user, 'Progress')
    await follow(user, 'Home')
    await follow(user, 'History')
    await heading('History')
    window.history.pushState({ idx: depth() + 1 }, '', '/settings')
    window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state as unknown }))
    await heading('Settings')
    const before = depth()

    await follow(user, 'Back')

    await heading('Home')
    expect(depth()).toBe(before + 1)
  })

  it('leaves a click that opens a new tab to the browser', async () => {
    const { user } = renderApp('/')
    await toAbout(user)

    await user.keyboard('{Control>}')
    await follow(user, 'Back')
    await user.keyboard('{/Control}')

    expect(window.location.pathname).toBe('/settings/about')
    expect(depth()).toBe(2)
  })
})

describe('the scroll position', () => {
  afterEach(() => void Reflect.deleteProperty(window, 'scrollY'))

  /** jsdom does not scroll: a window that does, on a page as tall as asked for. */
  function stubScrolling() {
    let top = 0
    let height = Infinity
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => top })
    vi.spyOn(window, 'scrollTo').mockImplementation((_: unknown, y?: number) => {
      top = Math.min(y ?? 0, height)
    })
    return {
      to: (y: number) => void (top = y),
      grow: (next: number) => void (height = next),
    }
  }

  it('is the top on a new screen, and the old place on the way back', async () => {
    const page = stubScrolling()
    const { user } = renderApp('/')
    await heading('Home')
    page.to(500)

    await follow(user, 'Settings')
    await heading('Settings')
    expect(window.scrollY).toBe(0)

    // Still loading: the page is too short to scroll to the old place yet.
    page.grow(100)
    await follow(user, 'Back')
    await heading('Home')
    page.grow(Infinity)

    await waitFor(() => expect(window.scrollY).toBe(500))
  })

  it('keeps the old place when it is left again before the list has loaded', async () => {
    const page = stubScrolling()
    const { user } = renderApp('/')
    await heading('Home')
    page.to(500)
    await follow(user, 'Settings')
    await heading('Settings')

    page.grow(100)
    await follow(user, 'Back')
    await heading('Home')
    // As Android's back gesture or the browser's buttons: nothing on the screen is touched.
    window.history.forward()
    await heading('Settings')
    page.grow(Infinity)
    window.history.back()
    await heading('Home')

    await waitFor(() => expect(window.scrollY).toBe(500))
  })
})
