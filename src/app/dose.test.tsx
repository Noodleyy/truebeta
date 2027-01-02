import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'

const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })

async function type(user: UserEvent, name: string, value: string) {
  await user.clear(field(name))
  if (value) await user.type(field(name), value)
}

/** A new Routine "Pull day" with Pull-up, its Prescription sheet open. */
async function openPrescription(user: UserEvent) {
  await startRoutine(user, 'Pull day')
  await addNewExercise(user, 'Pull-up', 'Reps')
  await click(user, /^Pull-up/)
}

async function startPullDay(user: UserEvent) {
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
  await heading('Pull-up')
}

describe('rest and tempo', () => {
  it('are planned in the Prescription and shown while logging', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)

    await click(user, 'Increase rest from')
    await click(user, 'Increase rest from')
    await type(user, 'Rest to', '180')
    await type(user, 'Tempo', '3010')
    await click(user, 'Done')
    await startPullDay(user)

    expect(screen.getByText('Rest 30–180 s · 3 s down, 1 s up')).toBeDefined()
  })

  it('read in words below the tempo as it is typed', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    const words = () => screen.queryByText(/ s (down|hold|up)/)?.textContent

    await type(user, 'Tempo', '231')
    expect(words()).toBeUndefined()
    await type(user, 'Tempo', '2310')
    expect(words()).toBe('2 s down, 3 s hold, 1 s up')
    expect(screen.getByRole('textbox', { name: 'Tempo', description: /2 s down/ })).toBeDefined()

    await type(user, 'Tempo', '0000')
    expect(words()).toBeUndefined()
  })

  it('take only a four-digit tempo and a range that goes up', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    const done = () => screen.getByRole('button', { name: 'Done' }).getAttribute('aria-disabled')

    await type(user, 'Tempo', '301')
    expect(screen.getByRole('alert').textContent).toMatch(/four/i)
    expect(done()).toBe('true')

    await type(user, 'Tempo', '')
    await type(user, 'Rest from', '90')
    await type(user, 'Rest to', '60')
    expect(screen.getByRole('alert').textContent).toMatch(/rest range ends below/i)
    expect(done()).toBe('true')
  })

  it('are left out when nothing is filled in', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Increase rest from')
    await click(user, 'Decrease rest from')
    await click(user, 'Done')
    await startPullDay(user)

    expect(screen.queryByText(/Rest|Tempo| s down/)).toBeNull()
  })
})

const addedWeightButton = () => screen.getByRole('button', { name: /^Added weight/ })
const check = (user: UserEvent) => click(user, 'Log set')
const circle = (name: string) => screen.findByRole('button', { name })

/** Opens the Added weight sheet, changes it and confirms. */
async function setAddedWeightTo(user: UserEvent, change: () => Promise<void>) {
  await user.click(addedWeightButton())
  await change()
  await click(user, 'Done')
}

/** Logs the three Sets of the only Exercise, up to the summary. */
async function logAll(user: UserEvent) {
  for (const set of [1, 2]) {
    await check(user)
    await circle(`Set ${set}, 5 reps`)
  }
  await check(user)
  await screen.findByRole('textbox', { name: 'Note' })
}

async function startAgain(user: UserEvent) {
  await user.click(screen.getByRole('link', { name: 'Home' }))
  await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
  await heading('Pull-up')
}

describe('Added weight', () => {
  it('is set once for all Sets in a sheet, and shows in the summary', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Done')
    await startPullDay(user)
    expect(addedWeightButton().getAttribute('aria-label')).toBe('Added weight, none')

    await setAddedWeightTo(user, async () => {
      await click(user, 'Increase added weight')
      await click(user, 'Increase added weight')
      await click(user, 'Increase added weight')
      await click(user, 'Decrease added weight')
    })

    await circle('Added weight, 1 kg')
    expect(document.activeElement).toBe(addedWeightButton())
    await logAll(user)
    expect(screen.getByText('5 · 5 · 5 reps · +1 kg')).toBeDefined()
  })

  it('takes typed decimals with a comma, and nothing that is not a number', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Done')
    await startPullDay(user)

    await user.click(addedWeightButton())
    await type(user, 'Added weight', 'ten')
    await click(user, 'Done')
    expect(screen.getByRole('alert').textContent).toMatch(/number/i)
    await type(user, 'Added weight', '2,25')
    await click(user, 'Done')

    await circle('Added weight, 2.25 kg')
  })

  it('starts from the Prescription, and then from last time', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await type(user, 'Added weight from', '10')
    await type(user, 'Added weight to', '15')
    await click(user, 'Done')
    await startPullDay(user)
    expect(screen.getByText('3 × 5')).toBeDefined()
    await circle('Added weight, 10 kg')

    await setAddedWeightTo(user, () => type(user, 'Added weight', '12.5'))
    await circle('Added weight, 12.5 kg')
    await logAll(user)
    await startAgain(user)

    await circle('Added weight, 12.5 kg')
  })

  it('can be taken off again', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Done')
    await startPullDay(user)
    await setAddedWeightTo(user, () => type(user, 'Added weight', '5'))
    await circle('Added weight, 5 kg')

    await setAddedWeightTo(user, () => type(user, 'Added weight', ''))

    await circle('Added weight, none')
    await logAll(user)
    expect(screen.getByText('5 · 5 · 5 reps')).toBeDefined()
  })
})

describe('Added weight from the Prescription', () => {
  it('does not come back once last time went without', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await type(user, 'Added weight from', '10')
    await click(user, 'Done')
    await startPullDay(user)
    await setAddedWeightTo(user, () => type(user, 'Added weight', ''))
    await circle('Added weight, none')
    await logAll(user)
    await startAgain(user)

    await circle('Added weight, none')
  })

  it('may start at zero, which is none', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await type(user, 'Added weight from', '0')
    await type(user, 'Added weight to', '5')
    await click(user, 'Done')
    await startPullDay(user)

    await circle('Added weight, none')
  })
})
