import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoutine } from '../../data/routines.ts'
import { agents, fakeBrowser } from '../../test/fakeBrowser.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { storedData } from '../../test/storedData.ts'
import sample from '../../test/fixtures/share-link-v1.txt?raw'

/** The sample link of version 1: "Pull day". */
const link = sample.trim().replace('https://truebeta.example', '')

/** An iPhone, in Safari or in the installed app. */
const fakeIphone = ({ installed = false } = {}) =>
  fakeBrowser({ userAgent: agents.iPhone, touchPoints: 5, installed })

const heading = (name: string, level = 1) => screen.findByRole('heading', { level, name })
const addButton = () => screen.findByRole('button', { name: 'Add to my routines' })
const sheet = () => screen.findByRole('dialog', { name: 'Install the app' })
const added = () => screen.findByText('“Pull day” is added to your routines.')
const elsewhere = () => screen.queryByText(/already use truebeta somewhere else/i)

describe('A Shared Routine on a first visit with an iPhone', () => {
  beforeEach(() => fakeIphone())
  afterEach(() => vi.unstubAllGlobals())

  it('shows its page before anything about installing', async () => {
    renderApp(link)

    await heading('Pull day', 2)
    expect(screen.queryByRole('heading', { name: 'Install the app' })).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeDefined()
    // The sheet has this.
    expect(elsewhere()).toBeNull()
  })

  it('leaves the install screen at every other address', async () => {
    const { user } = renderApp(link)
    await heading('Pull day', 2)

    await user.click(screen.getByRole('link', { name: 'Home' }))

    await heading('Install the app')
  })

  it('asks to install at “Add to my routines”, with the link to take along', async () => {
    const { user } = renderApp(link)
    await heading('Pull day', 2)

    await user.click(await addButton())

    const dialog = within(await sheet())
    expect(dialog.getAllByRole('listitem').map((step) => step.textContent)).toEqual([
      'Tap the Share button',
      'Tap “Add to Home Screen”',
      'Open the app from your Home Screen',
    ])
    expect(
      dialog.getByText('In the installed app, tap “New routine”, then “Paste a shared routine”.'),
    ).toBeDefined()
    await user.click(dialog.getByRole('button', { name: 'Copy link' }))
    await dialog.findByRole('button', { name: 'Copied' })
    expect(await navigator.clipboard.readText()).toBe(window.location.href)
  })

  it('stores nothing when the sheet is closed', async () => {
    const { user } = renderApp(link)
    await user.click(await addButton())

    await user.click(within(await sheet()).getByRole('button', { name: 'Close' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('link', { name: 'Home' }))
    await heading('Install the app')
    expect((await storedData()).routines).toEqual([])
  })

  it('keeps asking when the device is full, and nothing was added', async () => {
    const { user } = renderApp(link)
    await user.click(await addButton())
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })

    await user.click(within(await sheet()).getByRole('button', { name: 'Add without installing' }))

    expect((await screen.findByRole('alert')).textContent).toMatch(/your device is full/i)
    await user.click(await addButton())
    await sheet()
  })

  it('adds without installing, and does not ask to install after that', async () => {
    const first = renderApp(link)
    await first.user.click(await addButton())

    await first.user.click(
      within(await sheet()).getByRole('button', { name: 'Add without installing' }),
    )

    await heading('Home')
    await added()
    first.unmount()

    const { user } = renderApp(link)
    await user.click(await addButton())
    await screen.findByText('“Pull day (2)” is added to your routines.')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('adds at once for someone who chose before to go on without installing', async () => {
    const first = renderApp('/')
    await first.user.click(screen.getByRole('button', { name: 'Continue without installing' }))
    first.unmount()

    const { user } = renderApp(link)
    await heading('Pull day', 2)
    expect(elsewhere()).not.toBeNull()
    await user.click(await addButton())

    await added()
  })

  it('adds at once in the installed app', async () => {
    fakeIphone({ installed: true })
    await createRoutine({ name: 'Core', icon: 'power', colour: 1, prescriptions: [] })
    const { user } = renderApp(link)

    await user.click(await addButton())

    await added()
  })
})
