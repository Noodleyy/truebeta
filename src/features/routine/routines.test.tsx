import { cleanup, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

describe('Routines', () => {
  it('makes a Routine with a new Exercise and keeps it on Home', async () => {
    const { user } = renderApp('/')

    await startRoutine(user, 'Pull day')
    await addNewExercise(user, 'Weighted pull-up', 'Reps')
    expect(screen.getByRole('button', { name: /^Weighted pull-up/ }).textContent).toContain('3 × 5')
    await saveRoutine(user)

    expect(await screen.findByRole('link', { name: 'Pull day' })).toBeDefined()
    cleanup()
    const reloaded = renderApp('/')
    await reloaded.user.click(await screen.findByRole('link', { name: 'Pull day' }))

    const list = await screen.findByRole('list', { name: 'Exercises' })
    expect(within(list).getByText('Weighted pull-up')).toBeDefined()
  })
})

describe('Prescriptions', () => {
  async function openPrescription(measure: 'Reps' | 'Seconds') {
    const app = renderApp('/')
    await startRoutine(app.user, 'Core')
    await addNewExercise(app.user, 'Plank', measure)
    await app.user.click(row())
    return { ...app, sheet: within(screen.getByRole('dialog', { name: 'Plank' })) }
  }

  const row = () => screen.getByRole('button', { name: /^Plank/ })

  it('sets sets and reps as ranges with minus and plus', async () => {
    const { user, sheet } = await openPrescription('Reps')

    await user.click(sheet.getByRole('button', { name: 'Increase sets to' }))
    await user.click(sheet.getByRole('button', { name: 'Increase reps to' }))
    await user.click(sheet.getByRole('button', { name: 'Increase reps to' }))
    await user.click(sheet.getByRole('button', { name: 'Increase reps from' }))
    await user.click(sheet.getByRole('button', { name: 'Done' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(row().textContent).toContain('3–4 × 6–7')
    expect(document.activeElement).toBe(row())
  })

  it('names hold time for an Exercise measured in seconds', async () => {
    const { user, sheet } = await openPrescription('Seconds')

    await user.click(sheet.getByRole('button', { name: 'Decrease seconds from' }))
    await user.click(sheet.getByRole('button', { name: 'Done' }))

    expect(row().textContent).toContain('3 × 9–10 s')
  })

  it('does not save a range that ends below its start', async () => {
    const { user, sheet } = await openPrescription('Reps')

    await user.click(sheet.getByRole('button', { name: 'Increase sets from' }))
    const done = sheet.getByRole('button', { name: 'Done' })
    await user.click(done)

    expect(sheet.getByRole('alert').textContent).toMatch(/sets/i)
    expect(done.getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByRole('dialog')).toBeDefined()
    await user.click(sheet.getByRole('button', { name: 'Increase sets to' }))
    expect(sheet.queryByRole('alert')).toBeNull()
  })

  it('never goes below one, and closing the sheet changes nothing', async () => {
    const { user, sheet } = await openPrescription('Reps')

    for (let i = 0; i < 5; i++) {
      await user.click(sheet.getByRole('button', { name: 'Decrease sets from' }))
    }
    expect(sheet.getByRole('status', { name: 'Sets from' }).textContent).toBe('1')
    await user.click(sheet.getByRole('button', { name: 'Close' }))

    expect(row().textContent).toContain('3 × 5')
  })

  it('saves a typed name with Done too', async () => {
    const { user, sheet } = await openPrescription('Reps')

    const name = sheet.getByRole('textbox', { name: 'Exercise name' })
    await user.clear(name)
    await user.type(name, 'Side plank')
    await user.click(sheet.getByRole('button', { name: 'Done' }))

    expect(await screen.findByRole('button', { name: /^Side plank/ })).toBeDefined()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not accept a blank name', async () => {
    const { user, sheet } = await openPrescription('Reps')

    await user.clear(sheet.getByRole('textbox', { name: 'Exercise name' }))
    await user.click(sheet.getByRole('button', { name: 'Done' }))

    expect(sheet.getByRole('alert').textContent).toMatch(/name/i)
    expect(screen.getByRole('dialog', { name: 'Plank' })).toBeDefined()
  })

  it('removes a Prescription', async () => {
    const { user, sheet } = await openPrescription('Reps')

    await user.click(sheet.getByRole('button', { name: 'Remove from routine' }))

    expect(screen.queryByRole('button', { name: /^Plank/ })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add exercise' }))
  })

  it('renames the Exercise, also where it was chosen before', async () => {
    const { user, sheet } = await openPrescription('Reps')

    const name = sheet.getByRole('textbox', { name: 'Exercise name' })
    await user.clear(name)
    await user.type(name, 'Side plank')
    await user.click(sheet.getByRole('button', { name: 'Rename' }))

    expect(await screen.findByRole('dialog', { name: 'Side plank' })).toBeDefined()
    await user.click(sheet.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))
    expect(screen.getByRole('button', { name: 'Side plank' })).toBeDefined()
  })
})

describe('saved Routines', () => {
  it('edits a saved Routine and reuses an existing Exercise', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Core')
    await addNewExercise(user, 'Plank', 'Seconds')
    await saveRoutine(user)

    await user.click(await screen.findByRole('link', { name: 'Core' }))
    const name = await screen.findByRole('textbox', { name: 'Name' })
    await user.clear(name)
    await user.type(name, 'Core and more')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Plank' }))
    await saveRoutine(user)

    await user.click(await screen.findByRole('link', { name: 'Core and more' }))
    const list = await screen.findByRole('list', { name: 'Exercises' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.queryByRole('link', { name: 'Core' })).toBeNull()
  })

  it('asks for a name before saving a Routine or an Exercise', async () => {
    const { user } = renderApp('/routines/new')
    await screen.findByRole('textbox', { name: 'Name' })

    await saveRoutine(user)
    expect(screen.getByRole('alert').textContent).toMatch(/name/i)
    expect(window.location.pathname).toBe('/routines/new')

    await user.click(screen.getByRole('button', { name: 'Add exercise' }))
    const sheet = within(screen.getByRole('dialog'))
    await user.click(sheet.getByRole('button', { name: 'Create exercise' }))
    expect(sheet.getByRole('alert').textContent).toMatch(/name/i)
  })

  it('goes Home for a Routine that does not exist', async () => {
    renderApp('/routines/nothing')

    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeDefined()
  })
})
