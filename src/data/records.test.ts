import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createExercise, renameExercise, useExercises } from './exercises.ts'
import { createRoutine, updateRoutine, useRoutine } from './routines.ts'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('stored records', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('are stamped when made, and again when changed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(1000)
    const { id: exerciseId } = await createExercise({ name: 'Plank', measureType: 'seconds' })
    const { id: routineId } = await createRoutine({
      name: 'Core',
      icon: 'strength',
      colour: 1,
      prescriptions: [],
    })

    vi.setSystemTime(2000)
    await renameExercise(exerciseId, 'Side plank')
    await updateRoutine(routineId, {
      name: 'Abs',
      icon: 'power',
      colour: 2,
      prescriptions: [],
    })

    const exercises = renderHook(() => useExercises())
    const routine = renderHook(() => useRoutine(routineId))
    const stamps = { createdAt: 1000, updatedAt: 2000, deletedAt: null }
    await waitFor(() => {
      expect(exercises.result.current).toMatchObject([{ name: 'Side plank', ...stamps }])
      expect(routine.result.current).toMatchObject({ name: 'Abs', ...stamps })
    })
    expect(exerciseId).toMatch(uuid)
    expect(routineId).toMatch(uuid)
  })
})
