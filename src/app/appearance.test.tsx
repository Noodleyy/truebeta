import { act, cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'

/** The phone's light or dark setting, which jsdom does not have. */
function fakePhone(mode: 'light' | 'dark') {
  const colourScheme = Object.assign(new EventTarget(), { matches: mode === 'dark' })
  vi.stubGlobal('matchMedia', (query: string) =>
    query === '(prefers-color-scheme: dark)' ? colourScheme : { matches: false },
  )
  return {
    switchTo(next: 'light' | 'dark') {
      colourScheme.matches = next === 'dark'
      act(() => void colourScheme.dispatchEvent(new Event('change')))
    },
  }
}

const manifest = () => document.querySelector('link[rel="manifest"]')?.getAttribute('href')
const themeColours = () =>
  [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) =>
    meta.getAttribute('content'),
  )
/** What the stylesheet reads its colours from. */
const colours = () => ({ ...document.documentElement.dataset })

const choice = (group: string, name: string) =>
  within(screen.getByRole('group', { name: group })).getByRole<HTMLInputElement>('radio', { name })

// The build adds the manifest link; index.html has the two theme colours.
beforeEach(() => {
  document.head.innerHTML = `
    <meta name="theme-color" media="(prefers-color-scheme: light)">
    <meta name="theme-color" media="(prefers-color-scheme: dark)">
    <link rel="manifest" href="/manifest.webmanifest">`
})

afterEach(() => {
  cleanup()
  document.head.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('the Palette and the mode', () => {
  it('are Sunset and System until the athlete chooses', () => {
    fakePhone('light')
    renderApp('/settings')

    expect(screen.getByRole('heading', { level: 2, name: 'Appearance' })).toBeDefined()
    expect(choice('Palette', 'Sunset').checked).toBe(true)
    expect(choice('Mode', 'System').checked).toBe(true)
    expect(colours()).toEqual({ palette: 'sunset', mode: 'system' })
  })

  it('show at once, and are there the next time', async () => {
    fakePhone('light')
    const { user, unmount } = renderApp('/settings')

    await user.click(choice('Palette', 'Pastel'))
    await user.click(choice('Mode', 'Dark'))

    expect(colours()).toEqual({ palette: 'pastel', mode: 'dark' })
    expect(manifest()).toBe('/manifest-pastel-dark.webmanifest')
    unmount()

    renderApp('/settings')
    expect(choice('Palette', 'Pastel').checked).toBe(true)
    expect(choice('Mode', 'Dark').checked).toBe(true)
    expect(colours()).toEqual({ palette: 'pastel', mode: 'dark' })
  })

  it('can be chosen with the keyboard', async () => {
    const { user } = renderApp('/settings')

    choice('Mode', 'System').focus()
    await user.keyboard('{ArrowRight}')

    expect(choice('Mode', 'Light').checked).toBe(true)
    expect(colours().mode).toBe('light')
  })

  it('hold for this visit when the browser has no web storage', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    const { user } = renderApp('/settings')

    await user.click(choice('Palette', 'Pastel'))

    expect(choice('Palette', 'Pastel').checked).toBe(true)
    expect(colours().palette).toBe('pastel')
  })
})

const chrome = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile'
const firefox = 'Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0'

// The manifest colours the system bars of the installed app, the theme colours those of a tab.
describe.each([
  ['Chrome', chrome, 'Sunset', 'light', '/manifest.webmanifest', '#fbf5f7'],
  ['Chrome', chrome, 'Sunset', 'dark', '/manifest-dark.webmanifest', '#150c22'],
  ['Chrome', chrome, 'Pastel', 'light', '/manifest-pastel.webmanifest', '#f8f8fb'],
  ['Chrome', chrome, 'Pastel', 'dark', '/manifest-pastel-dark.webmanifest', '#12131b'],
  ['Firefox', firefox, 'Sunset', 'light', '/manifest-firefox.webmanifest', '#fbf5f7'],
  ['Firefox', firefox, 'Sunset', 'dark', '/manifest-dark-firefox.webmanifest', '#150c22'],
  ['Firefox', firefox, 'Pastel', 'light', '/manifest-pastel-firefox.webmanifest', '#f8f8fb'],
  ['Firefox', firefox, 'Pastel', 'dark', '/manifest-pastel-dark-firefox.webmanifest', '#12131b'],
] as const)('the system bars in %s', (_browser, userAgent, palette, mode, file, surface) => {
  const other = mode === 'light' ? 'dark' : 'light'

  beforeEach(() => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  })

  it(`follow the phone to ${palette} in ${mode}`, async () => {
    const phone = fakePhone(other)
    const { user } = renderApp('/settings')
    await user.click(choice('Palette', palette))

    phone.switchTo(mode)

    expect(manifest()).toBe(file)
    expect(themeColours()[mode === 'light' ? 0 : 1]).toBe(surface)
  })

  it(`follow the choice of ${palette} in ${mode}, whatever the phone says`, async () => {
    const phone = fakePhone(other)
    const { user } = renderApp('/settings')
    await user.click(choice('Palette', palette))
    await user.click(choice('Mode', mode === 'light' ? 'Light' : 'Dark'))

    expect(manifest()).toBe(file)
    expect(themeColours()).toEqual([surface, surface])
    phone.switchTo(other)
    expect(manifest()).toBe(file)
  })
})
