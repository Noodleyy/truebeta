import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addStep, createExercise } from '../../data/exercises.ts'
import { createRoutine } from '../../data/routines.ts'
import { deleteSession, setSessionNote, startSession, type Session } from '../../data/sessions.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { storedSessions, storeSessions } from '../../test/storedSessions.ts'
import { storedData } from '../../test/storedData.ts'

const record = (id: string, time: number) => ({
  id,
  createdAt: time,
  updatedAt: time,
  deletedAt: null,
})
const day = (of: number) => new Date(2026, 2, of, 12).getTime()

/**
 * "Pull day" with a Front lever row on Tuck and Advanced tuck, done twice with these reps, and a
 * Session of it started now, on 10 March.
 */
async function aRow({
  reps = [12, 11],
  addedWeight,
  choice,
}: { reps?: number[]; addedWeight?: number; choice?: 'off' } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(day(10))
  const { id } = await createExercise({ name: 'Front lever row', measureType: 'reps' })
  await addStep(id, 'Tuck')
  await addStep(id, 'Advanced tuck')
  const { exercises } = await storedData()
  const tuck = exercises[0]!.ladder![0]!.id
  const prescription = {
    id: 'p',
    exerciseId: id,
    sets: { min: 2, max: 2 },
    amount: { min: 8, max: 12 },
  }
  const routine = await createRoutine({
    name: 'Pull day',
    icon: 'power',
    colour: 2,
    prescriptions: [{ ...prescription, ...(choice && { progressHint: choice }) }],
  })
  const past = (of: number): Session => ({
    ...record(`s${of}`, day(of)),
    startedAt: day(of),
    note: '',
    routineId: routine.id,
    prescriptions: [prescription],
    exercises: [
      {
        id: `e${of}`,
        exerciseId: id,
        prescriptionId: 'p',
        step: tuck,
        ...(addedWeight !== undefined && { addedWeight }),
        sets: reps.map((value) => ({ measureType: 'reps' as const, value })),
      },
    ],
  })
  await storeSessions([past(3), past(6)])
  return startSession(routine)
}

const button = (name: string | RegExp) => screen.findByRole('button', { name })
const absent = (name: string | RegExp) => screen.queryByRole('button', { name })
const number = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Reps' }).value
const current = async () => (await storedSessions()).find((each) => !each.id.startsWith('s'))!

describe('the Progress hint while logging', () => {
  it('offers the next step, and takes it back', async () => {
    const session = await aRow()
    const { user } = renderApp(`/sessions/${session.id}`)
    const go = await button('Go to Advanced tuck')
    expect(screen.getByText('Last 2 times: 12 · 11 and 12 · 11 reps')).toBeDefined()
    expect(number()).toBe('12')

    await user.click(go)

    expect(await screen.findByText('Up to Advanced tuck, from 8 reps')).toBeDefined()
    expect(await button('Progression step, Advanced tuck')).toBeDefined()
    await waitFor(() => expect(number()).toBe('8'))
    await waitFor(() => expect(absent('Go to Advanced tuck')).toBeNull())
    await waitFor(() => expect(screen.queryByText(/^Last 2 times/)).toBeNull())
    await waitFor(async () => expect(document.activeElement).toBe(await button('Log set')))

    await user.click(await button('Back to Tuck'))

    expect(await button('Progression step, Tuck')).toBeDefined()
    expect(await button('Go to Advanced tuck')).toBeDefined()
    await waitFor(() => expect(number()).toBe('12'))
    await waitFor(async () => expect(document.activeElement).toBe(await button('Log set')))
  })

  it('keeps the way back after leaving the screen', async () => {
    const session = await aRow()
    // A Session with nothing in it is dropped on leaving.
    await setSessionNote(session.id, 'Cold')
    const { user } = renderApp(`/sessions/${session.id}`)
    await user.click(await button('Go to Advanced tuck'))
    await button('Back to Tuck')

    await user.click(screen.getByRole('link', { name: 'Back' }))
    await user.click(await screen.findByRole('link', { name: 'Continue' }))

    expect(await button('Back to Tuck')).toBeDefined()
    expect(number()).toBe('8')
  })

  it('has no way back once the first Set is logged', async () => {
    const session = await aRow()
    const { user } = renderApp(`/sessions/${session.id}`)
    await user.click(await button('Go to Advanced tuck'))
    await button('Back to Tuck')

    await user.click(await button('Log set'))

    await waitFor(() => expect(absent('Back to Tuck')).toBeNull())
    await waitFor(() => expect(screen.queryByText(/^Up to/)).toBeNull())
    await waitFor(async () =>
      expect((await current()).exercises[0]!.sets[0]).toMatchObject({ value: 8 }),
    )
  })

  it('offers more weight, on the button of the Added weight', async () => {
    const session = await aRow({ addedWeight: 10 })
    const { user } = renderApp(`/sessions/${session.id}`)
    await user.click(await button('Go to 12.5 kg'))
    expect(await button('Added weight, 12.5 kg')).toBeDefined()
    await user.click(await button('Back to 10 kg'))
    expect(await button('Added weight, 10 kg')).toBeDefined()
  })

  it('offers to go easier', async () => {
    const session = await aRow({ reps: [7, 7], addedWeight: 2.5 })
    const { user } = renderApp(`/sessions/${session.id}`)
    expect(await screen.findByText('Below 8 the last 2 times: 7 · 7 and 7 · 7 reps')).toBeDefined()
    await user.click(await button('Take the weight off'))
    expect(await screen.findByText('Down to no weight, from 8 reps')).toBeDefined()
    expect(await button('Added weight, none')).toBeDefined()
    expect(await button('Back to 2.5 kg')).toBeDefined()
  })

  it('is gone without the Sessions that gave it', async () => {
    const session = await aRow()
    renderApp(`/sessions/${session.id}`)
    await button('Go to Advanced tuck')
    await deleteSession('s3')
    await waitFor(() => expect(absent('Go to Advanced tuck')).toBeNull())
  })

  it('does not show with the hint off for the Prescription', async () => {
    const session = await aRow({ choice: 'off' })
    renderApp(`/sessions/${session.id}`)
    await button('Log set')
    await screen.findByText(/^Last time/)
    expect(absent('Go to Advanced tuck')).toBeNull()
  })
})
