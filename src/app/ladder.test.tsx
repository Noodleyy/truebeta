import { cleanup, screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'
import { moveToTop } from '../test/reorder.ts'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'

const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const circle = (name: string) => screen.findByRole('button', { name })
const ladder = () => screen.getByRole('dialog', { name: 'Progression steps' })
const steps = () =>
  within(ladder())
    .queryAllByRole('listitem')
    .map((row) => row.getAttribute('aria-label'))

/** A new Routine "Levers" with Front lever, its Prescription sheet open. */
async function openPrescription(user: UserEvent) {
  await startRoutine(user, 'Levers')
  await addNewExercise(user, 'Front lever', 'Seconds')
  await click(user, /^Front lever/)
}

/** Adds steps in the open ladder sheet, waiting for each. */
async function addSteps(user: UserEvent, ...names: string[]) {
  for (const name of names) {
    await user.type(within(ladder()).getByRole('textbox', { name: 'New step' }), `${name}{Enter}`)
    await within(ladder()).findByRole('listitem', { name })
  }
}

async function makeLadder(user: UserEvent, ...names: string[]) {
  await click(user, 'Progression steps')
  await addSteps(user, ...names)
  await user.click(within(ladder()).getByRole('button', { name: 'Close' }))
}

describe('the Progression ladder of an Exercise', () => {
  it('takes new steps, hardest last, and keeps them', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Progression steps')

    await addSteps(user, 'Tuck', 'Straddle')

    expect(steps()).toEqual(['Tuck', 'Straddle'])
    await user.click(within(ladder()).getByRole('button', { name: 'Close' }))
    await click(user, 'Progression steps')
    expect(steps()).toEqual(['Tuck', 'Straddle'])
  })

  it('renames a step', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Progression steps')
    await addSteps(user, 'Tuck', 'Stradle')

    await click(user, 'Rename Stradle')
    const name = within(ladder()).getByRole('textbox', { name: 'New name for Stradle' })
    await user.clear(name)
    await user.type(name, 'Straddle{Enter}')

    await within(ladder()).findByRole('listitem', { name: 'Straddle' })
    expect(steps()).toEqual(['Tuck', 'Straddle'])
  })

  it('takes a step off that nothing uses', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Progression steps')
    await addSteps(user, 'Tuck', 'Straddle')

    await click(user, 'Remove Tuck')

    await vi.waitFor(() => expect(steps()).toEqual(['Straddle']))
  })

  it('is put in order with the keyboard', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Progression steps')
    await addSteps(user, 'Tuck', 'Straddle', 'Full')

    await moveToTop(user, 'Full')

    await vi.waitFor(() => expect(steps()).toEqual(['Full', 'Tuck', 'Straddle']))
  })
})

const select = (name: string) => screen.getByRole<HTMLSelectElement>('combobox', { name })
const choose = (user: UserEvent, name: string, step: string) =>
  user.selectOptions(select(name), step)
const stepButton = () => screen.getByRole('button', { name: /^Progression step,/ })
const done = () => screen.getByRole('button', { name: 'Done' }).getAttribute('aria-disabled')

async function startLevers(user: UserEvent) {
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Levers' }))
  await heading('Front lever')
}

async function startAgain(user: UserEvent) {
  await user.click(screen.getByRole('link', { name: 'Home' }))
  await user.click(await screen.findByRole('button', { name: 'Start Levers' }))
  await heading('Front lever')
}

/** Picks a step in the sheet of the logging screen, and waits for it to be stored. */
async function pickStep(user: UserEvent, name: string) {
  await user.click(stepButton())
  const sheet = screen.getByRole('dialog', { name: 'Progression step' })
  await user.click(within(sheet).getByRole('button', { name }))
  await circle(`Progression step, ${name}`)
}

/** Logs the three Sets of the only Exercise, up to the summary. */
async function logAll(user: UserEvent) {
  for (const set of [1, 2]) {
    await click(user, 'Log set')
    await circle(`Set ${set}, 10 seconds`)
  }
  await click(user, 'Log set')
  await screen.findByRole('textbox', { name: 'Note' })
}

/** A Routine with a ladder of three steps and the given planned ends, its sheet closed. */
async function planLevers(user: UserEvent, from?: string, to?: string) {
  await openPrescription(user)
  await makeLadder(user, 'Tuck', 'Straddle', 'Full')
  if (from) await choose(user, 'Progression step from', from)
  if (to) await choose(user, 'Progression step to', to)
  await click(user, 'Done')
}

describe('a planned Progression step', () => {
  it('may be a range, shown in the Routine and while logging', async () => {
    const { user } = renderApp('/')
    await planLevers(user, 'Tuck', 'Straddle')

    expect(screen.getByRole('button', { name: /^Front lever/ }).textContent).toContain(
      '3 × 10 s · Tuck–Straddle',
    )
    await startLevers(user)
    expect(screen.getByText('3 × 10 s · Tuck–Straddle')).toBeDefined()
  })

  it('takes no range that ends below its start', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await makeLadder(user, 'Tuck', 'Straddle')

    await choose(user, 'Progression step from', 'Straddle')
    await choose(user, 'Progression step to', 'Tuck')

    expect(screen.getByRole('alert').textContent).toMatch(/step range ends below/i)
    expect(done()).toBe('true')
  })

  it('is not offered without a ladder', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)

    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('keeps its step in the ladder, also before the Routine is saved', async () => {
    const { user } = renderApp('/')
    await planLevers(user, 'Tuck')
    await click(user, /^Front lever/)
    await click(user, 'Progression steps')

    await click(user, 'Remove Tuck')

    expect(within(ladder()).getByRole('alert').textContent).toMatch(/Tuck is used/)
    expect(steps()).toEqual(['Tuck', 'Straddle', 'Full'])
  })
})

describe('the Progression step while logging', () => {
  it('starts at the low end of the Prescription, and shows in the summary', async () => {
    const { user } = renderApp('/')
    await planLevers(user, 'Straddle', 'Full')
    await startLevers(user)

    await circle('Progression step, Straddle')
    await logAll(user)
    expect(screen.getByText('10 · 10 · 10 s · Straddle')).toBeDefined()
  })

  it('starts at the first step when none is planned', async () => {
    const { user } = renderApp('/')
    await planLevers(user)
    await startLevers(user)

    await circle('Progression step, Tuck')
  })

  it('starts from last time once something was logged', async () => {
    const { user } = renderApp('/')
    await planLevers(user, 'Tuck')
    await startLevers(user)
    await pickStep(user, 'Full')
    expect(document.activeElement).toBe(stepButton())
    await logAll(user)

    await startAgain(user)

    await circle('Progression step, Full')
  })

  it('has no button without a ladder', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Done')
    await startLevers(user)

    expect(screen.queryByRole('button', { name: /^Progression step/ })).toBeNull()
  })

  it('stays the same step after it is renamed and moved, and cannot be removed', async () => {
    const { user } = renderApp('/')
    await planLevers(user)
    await startLevers(user)
    await pickStep(user, 'Straddle')
    await logAll(user)
    await user.click(screen.getByRole('link', { name: 'Home' }))
    await user.click(await screen.findByRole('link', { name: /^Levers/ }))
    await user.click(await screen.findByRole('button', { name: /^Front lever/ }))
    await click(user, 'Progression steps')

    await click(user, 'Remove Straddle')
    expect(within(ladder()).getByRole('alert').textContent).toMatch(/Straddle is used/)

    await click(user, 'Rename Straddle')
    const name = within(ladder()).getByRole('textbox', { name: 'New name for Straddle' })
    await user.clear(name)
    await user.type(name, 'Wide straddle{Enter}')
    await within(ladder()).findByRole('listitem', { name: 'Wide straddle' })
    await moveToTop(user, 'Wide straddle')
    await vi.waitFor(() => expect(steps()).toEqual(['Wide straddle', 'Tuck', 'Full']))

    await user.click(within(ladder()).getByRole('button', { name: 'Close' }))
    await click(user, 'Done')
    await user.click(screen.getByRole('link', { name: 'Back' }))
    await user.click(screen.getByRole('link', { name: 'History' }))
    await user.click(await screen.findByRole('link', { name: /Levers/ }))
    expect(await screen.findByText('10 · 10 · 10 s · Wide straddle')).toBeDefined()
  })
})

describe('what keeps a step in the ladder', () => {
  it('is also a step that was just unchosen, as the draft still holds it', async () => {
    const { user } = renderApp('/')
    await planLevers(user, 'Tuck')
    await click(user, /^Front lever/)
    await choose(user, 'Progression step from', '–')
    await choose(user, 'Progression step to', '–')
    await click(user, 'Progression steps')

    await click(user, 'Remove Tuck')

    expect(within(ladder()).getByRole('alert').textContent).toMatch(/Tuck is used/)
  })

  it('is not a Session with nothing logged, which no screen shows', async () => {
    const { user } = renderApp('/')
    await planLevers(user)
    await startLevers(user)
    // As after closing the app on the logging screen: nothing discards the Session.
    cleanup()
    const again = renderApp('/')
    await again.user.click(await screen.findByRole('link', { name: 'Levers' }))
    await again.user.click(await screen.findByRole('button', { name: /^Front lever/ }))
    await click(again.user, 'Progression steps')

    await click(again.user, 'Remove Tuck')

    await vi.waitFor(() => expect(steps()).toEqual(['Straddle', 'Full']))
  })
})

describe('a ladder made after the Session started', () => {
  it('gives no step to a Set that is only corrected', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Done')
    await startLevers(user)
    await logAll(user)
    await user.click(screen.getByRole('link', { name: 'Done' }))
    await user.click(await screen.findByRole('link', { name: /^Levers/ }))
    await user.click(await screen.findByRole('button', { name: /^Front lever/ }))
    await makeLadder(user, 'Tuck', 'Straddle')
    await click(user, 'Done')
    await user.click(screen.getByRole('link', { name: 'Back' }))
    await user.click(await screen.findByRole('link', { name: 'History' }))
    await user.click(await screen.findByRole('link', { name: /Levers/ }))
    await user.click(await screen.findByRole('link', { name: /^Front lever/ }))

    await user.click(await circle('Set 1, 10 seconds'))
    await click(user, 'Increase seconds')
    await click(user, 'Log set')

    expect(await screen.findByText('11 · 10 · 10 s')).toBeDefined()
  })

  it('gives the Session its first step', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Done')
    await startLevers(user)
    await click(user, 'Log set')
    await circle('Set 1, 10 seconds')
    await user.click(screen.getByRole('link', { name: 'Back' }))
    await user.click(await screen.findByRole('link', { name: /^Levers/ }))
    await user.click(await screen.findByRole('button', { name: /^Front lever/ }))
    await makeLadder(user, 'Tuck', 'Straddle')
    await click(user, 'Done')
    await user.click(screen.getByRole('link', { name: 'Back' }))
    await user.click(await screen.findByRole('link', { name: 'Continue' }))

    await circle('Progression step, Tuck')
    await click(user, 'Log set')
    await circle('Set 2, 10 seconds')
    await click(user, 'Log set')
    expect(await screen.findByText('10 · 10 · 10 s · Tuck')).toBeDefined()
  })
})
