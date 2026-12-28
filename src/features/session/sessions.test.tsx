import { cleanup, screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

/** Makes a Routine of the given Exercises, each 3 × 5 reps or 3 × 10 s, and starts it. */
async function startSession(user: UserEvent, exercises: [string, 'Reps' | 'Seconds'][]) {
  await startRoutine(user, 'Pull day')
  for (const [name, measure] of exercises) await addNewExercise(user, name, measure)
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const check = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Log set' }))
/** Logs the three Sets of the Exercise on screen, each once the one before it shows. */
async function logThree(user: UserEvent, value: string) {
  await check(user)
  await screen.findByRole('button', { name: `Set 1, ${value}` })
  await check(user)
  await screen.findByRole('button', { name: `Set 2, ${value}` })
  await check(user)
}

const sets = () =>
  within(screen.getByRole('group', { name: 'Sets' }))
    .getAllByRole('button', { name: /^Set \d/ })
    .map((set) => set.getAttribute('aria-label'))

describe('logging a Session', () => {
  it('logs every Set with one button, and keeps the Session in History', async () => {
    const { user } = renderApp('/')
    await startSession(user, [
      ['Pull-up', 'Reps'],
      ['Plank', 'Seconds'],
    ])

    await heading('Pull-up')
    await logThree(user, '5 reps')
    await heading('Plank')
    await logThree(user, '10 seconds')

    await screen.findByRole('textbox', { name: 'Note' })
    const logged = screen.getByRole('list', { name: 'Logged' })
    expect(
      within(logged)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Pull-up5 · 5 · 5 reps', 'Plank10 · 10 · 10 s'])

    await user.click(screen.getByRole('link', { name: 'Done' }))
    await heading('Home')
    await user.click(screen.getByRole('link', { name: 'History' }))
    await user.click(await screen.findByRole('link', { name: /Pull day/ }))
    expect(await screen.findByRole('list', { name: 'Logged' })).toBeDefined()
    expect(screen.getByText('5 · 5 · 5 reps')).toBeDefined()
  })
})

const number = (label = 'Reps') => screen.getByRole<HTMLInputElement>('textbox', { name: label })
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const tab = (user: UserEvent, name: string) => user.click(screen.getByRole('link', { name }))

async function type(user: UserEvent, value: string, label = 'Reps') {
  await user.clear(number(label))
  if (value) await user.type(number(label), value)
}

/** Waits until the stored Set shows up in its circle. */
const circle = (name: string) => screen.findByRole('button', { name })

/** As after closing the app: a new app at the same address, over the same data. */
function reload() {
  const path = window.location.pathname
  cleanup()
  return renderApp(path)
}

describe('the number', () => {
  it('starts at the low end of the range, and changes with minus, plus and typing', async () => {
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')
    expect(screen.getByText('3 × 5')).toBeDefined()
    expect(sets()).toEqual(['Set 1, empty', 'Set 2, empty', 'Set 3, empty'])
    expect(number().value).toBe('5')

    await click(user, 'Increase reps')
    await click(user, 'Increase reps')
    await click(user, 'Decrease reps')
    await check(user)
    await circle('Set 1, 6 reps')
    // The unit is not shown, but the number keeps it in its name.
    expect(screen.queryByText('reps')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Reps' })).toBe(number())
    expect(number().value).toBe('5')

    await type(user, '12')
    await check(user)
    await circle('Set 2, 12 reps')
  })

  it('logs nothing that is not a whole number of at least one', async () => {
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')

    await type(user, '0')
    await check(user)

    expect(screen.getByRole('alert').textContent).toMatch(/whole number/i)
    expect(screen.getByRole('button', { name: 'Log set' }).getAttribute('aria-disabled')).toBe(
      'true',
    )
    await click(user, 'Increase reps')
    expect(number().value).toBe('6')
    expect(sets()[0]).toBe('Set 1, empty')
  })

  it('is not stored until it is confirmed', async () => {
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')
    await check(user)
    await circle('Set 1, 5 reps')
    await type(user, '8')

    const again = reload()

    await circle('Set 1, 5 reps')
    expect(sets()).toEqual(['Set 1, 5 reps', 'Set 2, empty', 'Set 3, empty'])
    expect(number().value).toBe('5')
    await tab(again.user, 'History')
    await again.user.click(await screen.findByRole('link', { name: /Pull day/ }))
    expect(await screen.findByText('5 reps')).toBeDefined()
  })
})

describe('the Sets', () => {
  it('can be corrected, and an extra one added', async () => {
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')
    await check(user)
    await circle('Set 1, 5 reps')

    await click(user, 'Set 1, 5 reps')
    expect(number().value).toBe('5')
    await type(user, '7')
    await check(user)
    await circle('Set 1, 7 reps')

    await click(user, 'Add set')
    await circle('Set 4, empty')
    reload()
    await circle('Set 4, empty')
    expect(sets()).toEqual(['Set 1, 7 reps', 'Set 2, empty', 'Set 3, empty', 'Set 4, empty'])
  })

  it('left empty earlier are asked for before the next Exercise', async () => {
    const { user } = renderApp('/')
    await startSession(user, [
      ['Pull-up', 'Reps'],
      ['Plank', 'Seconds'],
    ])
    await heading('Pull-up')

    await click(user, 'Set 3, empty')
    await check(user)
    await circle('Set 3, 5 reps')
    await check(user)
    await circle('Set 1, 5 reps')
    expect(screen.getByRole('img', { name: 'Exercise 1 of 2' })).toBeDefined()
    await check(user)

    await heading('Plank')
    expect(screen.getByRole('img', { name: 'Exercise 2 of 2' })).toBeDefined()
    expect(number('Seconds').value).toBe('10')
  })
})

describe('Sessions', () => {
  it('discards a Session without a logged Set or note on leaving', async () => {
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')
    const abandoned = window.location.pathname

    await tab(user, 'History')
    expect(screen.queryByRole('link', { name: /Pull day/ })).toBeNull()
    await tab(user, 'Home')
    expect(screen.queryByRole('link', { name: 'Continue' })).toBeNull()

    cleanup()
    renderApp(abandoned)
    await heading('Home')
  })

  it('keeps a Session that has only a note', async () => {
    const { user } = renderApp('/')
    await startSession(user, [])
    await user.click(await screen.findByRole('link', { name: 'Finish' }))
    await user.type(await screen.findByRole('textbox', { name: 'Note' }), 'Sore fingers')

    await tab(user, 'History')
    await user.click(await screen.findByRole('link', { name: /Pull day/ }))

    const note = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Note' })
    expect(note.value).toBe('Sore fingers')
  })

  it('are listed newest first, and Continue opens the one started last today', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 2, 1, 10))
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')
    await check(user)
    await circle('Set 1, 5 reps')

    vi.setSystemTime(new Date(2026, 2, 2, 9))
    await tab(user, 'Home')
    expect(screen.queryByRole('link', { name: 'Continue' })).toBeNull()
    await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
    await heading('Pull-up')
    await type(user, '9')
    await check(user)
    await circle('Set 1, 9 reps')

    vi.setSystemTime(new Date(2026, 2, 2, 18))
    await tab(user, 'History')
    const rows = await screen.findAllByRole('link', { name: /Pull day/ })
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('2 Mar 2026'),
      expect.stringContaining('1 Mar 2026'),
    ])
    await tab(user, 'Home')
    await user.click(await screen.findByRole('link', { name: 'Continue' }))
    await circle('Set 1, 9 reps')
  })

  it('keeps its own copy of the Prescriptions when the Routine changes', async () => {
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')
    await check(user)
    await circle('Set 1, 5 reps')

    await tab(user, 'Home')
    await user.click(await screen.findByRole('link', { name: /^Pull day/ }))
    await user.click(await screen.findByRole('button', { name: /^Pull-up/ }))
    await click(user, 'Increase sets to')
    await click(user, 'Increase reps to')
    await click(user, 'Increase reps from')
    await click(user, 'Done')
    await saveRoutine(user)

    await user.click(await screen.findByRole('link', { name: 'Continue' }))
    await heading('Pull-up')
    expect(screen.getByText('3 × 5')).toBeDefined()
    expect(number().value).toBe('5')
  })

  it('says so when a Set cannot be saved', async () => {
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')

    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    await check(user)

    expect((await screen.findByRole('alert')).textContent).toMatch(/device is full/i)
    expect(sets()[0]).toBe('Set 1, empty')
  })
})

describe('last time', () => {
  /** Starts Pull day again, a day after the Session before it. */
  async function startNextDay(user: UserEvent, day: number) {
    vi.setSystemTime(new Date(2026, 2, day, 10))
    await tab(user, 'Home')
    await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
    await heading('Pull-up')
  }

  it('suggests the value of the same Set, else of the final Set, and hints the same Set', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 2, 1, 10))
    const { user } = renderApp('/')
    await startSession(user, [['Pull-up', 'Reps']])
    await heading('Pull-up')
    expect(screen.queryByText(/Last time/)).toBeNull()
    for (const [set, value] of [
      [1, '8'],
      [2, '7'],
      [3, '6'],
    ] as const) {
      await type(user, value)
      await check(user)
      // The last Set leaves for the summary.
      if (set < 3) await circle(`Set ${set}, ${value} reps`)
    }
    await screen.findByRole('textbox', { name: 'Note' })

    await startNextDay(user, 2)
    expect(number().value).toBe('8')
    expect(screen.getByText('Last time: 8 reps')).toBeDefined()
    await check(user)
    await circle('Set 1, 8 reps')
    expect(number().value).toBe('7')
    expect(screen.getByText('Last time: 7 reps')).toBeDefined()

    await click(user, 'Add set')
    await circle('Set 4, empty')
    expect(number().value).toBe('6')
    expect(screen.queryByText(/Last time/)).toBeNull()
  })
})
