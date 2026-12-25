import { act, cleanup } from '@testing-library/react'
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

// The build adds this link to index.html.
beforeEach(() => {
  document.head.insertAdjacentHTML(
    'beforeend',
    '<link rel="manifest" href="/manifest.webmanifest">',
  )
})

afterEach(() => {
  cleanup()
  document.querySelector('link[rel="manifest"]')?.remove()
  vi.unstubAllGlobals()
})

describe('the manifest, which colours the system bars of the installed app', () => {
  it.each([
    ['light', '/manifest.webmanifest'],
    ['dark', '/manifest-dark.webmanifest'],
  ] as const)('is the %s one on a phone set to %s', (mode, file) => {
    fakePhone(mode)

    renderApp('/')

    expect(manifest()).toBe(file)
  })

  it('follows the setting when it changes', () => {
    const phone = fakePhone('light')
    renderApp('/')

    phone.switchTo('dark')
    expect(manifest()).toBe('/manifest-dark.webmanifest')

    phone.switchTo('light')
    expect(manifest()).toBe('/manifest.webmanifest')
  })
})
