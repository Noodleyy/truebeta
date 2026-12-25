import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import packageJson from '../../../package.json' with { type: 'json' }
import { renderApp } from '../../test/renderApp.tsx'

/** What jsdom does not have: the storage permission and the service worker. */
function fakeBrowser({
  persisted = false,
  granted = false,
  cached = true,
}: { persisted?: boolean; granted?: boolean; cached?: boolean } = {}) {
  let isPersisted = persisted
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 Chrome/140.0',
    storage: {
      persisted: () => Promise.resolve(isPersisted),
      persist: () => {
        isPersisted = granted
        return Promise.resolve(granted)
      },
    },
    serviceWorker: {
      ready: cached ? Promise.resolve({}) : new Promise(() => {}),
      getRegistration: () => Promise.resolve(undefined),
    },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const askAgain = () => screen.queryByRole('button', { name: 'Ask again' })

describe('Settings', () => {
  it('opens from Home and leads back', async () => {
    const { user } = renderApp('/')

    await user.click(screen.getByRole('link', { name: 'Settings' }))
    await heading('Settings')
    expect(window.location.pathname).toBe('/settings')

    await user.click(screen.getByRole('link', { name: 'Back' }))
    await heading('Home')
  })

  it('ends with the name and the version of the app', async () => {
    renderApp('/settings')
    await heading('Settings')

    const version = screen.getByText(`TrueBeta ${packageJson.version}`)
    expect(screen.getByRole('main').lastElementChild).toBe(version)
  })

  it('says that the storage is protected, with nothing to ask', async () => {
    fakeBrowser({ persisted: true })
    renderApp('/settings')

    expect(await screen.findByText(/your data is protected/i)).toBeDefined()
    expect(askAgain()).toBeNull()
  })

  it('explains the risk, and protects the storage when asking again is granted', async () => {
    fakeBrowser({ granted: true })
    const { user } = renderApp('/settings')
    expect(await screen.findByText(/may clear your data when storage is full/i)).toBeDefined()

    await user.click(askAgain()!)

    const answer = await screen.findByText(/your data is protected/i)
    expect(screen.queryByText(/may clear your data/i)).toBeNull()
    expect(askAgain()).toBeNull()
    // The button is gone, so the focus moves to the answer.
    expect(document.activeElement?.contains(answer)).toBe(true)
    expect(document.activeElement).not.toBe(document.body)
  })

  it('says so when the browser refuses again', async () => {
    fakeBrowser()
    const { user } = renderApp('/settings')
    await screen.findByText(/may clear your data/i)

    await user.click(askAgain()!)

    expect(await screen.findByText(/browser said no/i)).toBeDefined()
    expect(askAgain()).not.toBeNull()
  })

  it('counts a browser without the permission as not protected', async () => {
    renderApp('/settings')

    expect(await screen.findByText(/may clear your data/i)).toBeDefined()
  })

  it('says that the app works offline only once it is cached', async () => {
    fakeBrowser({ cached: false })
    const first = renderApp('/settings')
    expect(await screen.findByText('Not ready for offline use')).toBeDefined()
    expect(screen.queryByText('Works offline')).toBeNull()
    first.unmount()

    fakeBrowser({ cached: true })
    renderApp('/settings')
    expect(await screen.findByText('Works offline')).toBeDefined()
    expect(screen.queryByText('Not ready for offline use')).toBeNull()
  })
})

describe('About', () => {
  it('opens from Settings and explains the app', async () => {
    const { user } = renderApp('/settings')

    await user.click(screen.getByRole('link', { name: 'About this app' }))
    await heading('About this app')

    expect(screen.getByText(/tracker for climbing-related training/i)).toBeDefined()
    expect(screen.getByText(/no account, no server, no tracking/i)).toBeDefined()
    expect(screen.getByText(/works without internet/i)).toBeDefined()
    expect(screen.getByText(/make a backup/i)).toBeDefined()
    expect(screen.getByText(`Version ${packageJson.version}`)).toBeDefined()
  })
})
