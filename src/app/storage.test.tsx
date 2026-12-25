import { screen, waitFor } from '@testing-library/react'
import { IDBObjectStore } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'
import { renderApp } from '../test/renderApp.tsx'

/** The browser's storage permission, which jsdom does not have. */
function fakeBrowser({ firefox = false, installed = false, persisted = false } = {}) {
  const persist = vi.fn(() => Promise.resolve(false))
  vi.stubGlobal('navigator', {
    userAgent: firefox ? 'Mozilla/5.0 Gecko/20100101 Firefox/140.0' : 'Mozilla/5.0 Chrome/140.0',
    storage: { persist, persisted: () => Promise.resolve(persisted) },
  })
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: installed && query === '(display-mode: standalone)',
  }))
  return persist
}

async function saveARoutine(name: string) {
  const app = renderApp('/')
  await startRoutine(app.user, name)
  await saveRoutine(app.user)
  await screen.findByRole('link', { name })
  return app
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('persistent storage', () => {
  it('is asked for after the first write in a browser tab, not before', async () => {
    const persist = fakeBrowser()
    const app = renderApp('/')
    await settle()
    expect(persist).not.toHaveBeenCalled()

    await startRoutine(app.user, 'One')
    await saveRoutine(app.user)
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(1))
    // It is asked before the app is back on Home.
    await screen.findByRole('link', { name: 'One' })

    await startRoutine(app.user, 'Two')
    await saveRoutine(app.user)
    await screen.findByRole('link', { name: 'Two' })
    await settle()
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('is asked for on every start when installed', async () => {
    const persist = fakeBrowser({ installed: true, firefox: true })
    renderApp('/').unmount()
    renderApp('/')

    await waitFor(() => expect(persist).toHaveBeenCalledTimes(2))
  })

  it('is asked for only once ever in a Firefox tab, which prompts', async () => {
    const persist = fakeBrowser({ firefox: true })
    const first = await saveARoutine('One')
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(1))
    first.unmount()

    sessionStorage.clear() // a new tab
    await saveARoutine('Two')
    await settle()
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('is not asked for after a write in Firefox when Settings asked already', async () => {
    const persist = fakeBrowser({ firefox: true })
    const { user, unmount } = renderApp('/settings')
    await user.click(await screen.findByRole('button', { name: 'Ask again' }))
    await screen.findByText(/browser said no/i)
    unmount()

    await saveARoutine('One')
    await settle()

    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('does not call a stored record unsaved when the request itself fails', async () => {
    fakeBrowser()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Not allowed', 'SecurityError')
    })

    await saveARoutine('One')

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('is not asked for again once granted', async () => {
    const persist = fakeBrowser({ persisted: true })
    await saveARoutine('One')
    await settle()

    expect(persist).not.toHaveBeenCalled()
  })
})

describe('a full disk', () => {
  const fillDisk = () => {
    const full = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    }
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(full)
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(full)
  }

  it('says so when a Routine cannot be saved, and keeps what was typed', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Core')
    fillDisk()

    await saveRoutine(user)

    expect((await screen.findByRole('alert')).textContent).toMatch(/device is full/i)
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Core')
  })

  it('says so when an Exercise cannot be created', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Core')
    fillDisk()

    await expect(addNewExercise(user, 'Plank', 'Reps')).rejects.toThrow()

    expect(screen.getByRole('alert').textContent).toMatch(/device is full/i)
  })

  it('says so when an Exercise cannot be renamed', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Core')
    await addNewExercise(user, 'Plank', 'Reps')
    await user.click(screen.getByRole('button', { name: /^Plank/ }))
    fillDisk()

    await user.type(screen.getByRole('textbox', { name: 'Exercise name' }), ' long')
    await user.click(screen.getByRole('button', { name: 'Rename' }))

    expect((await screen.findByRole('alert')).textContent).toMatch(/device is full/i)
  })
})
