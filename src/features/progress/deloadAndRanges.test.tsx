import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
// Loaded up front: the first import of the chart library is too slow for a waiting test.
import './ProgressChart.tsx'
import type { Range } from '../../data/routines.ts'
import type { Session } from '../../data/sessions.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { storeExercises } from '../../test/storedData.ts'
import { storeSessions } from '../../test/storedSessions.ts'

const heavy = { min: 1, max: 5 }
const light = { min: 8, max: 12 }

const record = { updatedAt: 0, deletedAt: null }

/** A Session on a day of March 2026 with one Set of Row. */
function session(
  day: number,
  value: number,
  { range, deload, addedWeight }: { range?: Range; deload?: boolean; addedWeight?: number } = {},
): Session {
  const startedAt = new Date(2026, 2, day, 10).getTime()
  return {
    ...record,
    id: `day-${day}`,
    createdAt: startedAt,
    startedAt,
    note: '',
    routineId: null,
    ...(deload && { deload }),
    prescriptions: range
      ? [{ id: 'p', exerciseId: 'row', sets: { min: 1, max: 1 }, amount: range }]
      : [],
    exercises: [
      {
        id: `e-${day}`,
        exerciseId: 'row',
        ...(range && { prescriptionId: 'p' }),
        sets: [{ measureType: 'reps', value }],
        ...(addedWeight && { addedWeight }),
      },
    ],
  }
}

async function store(...sessions: Session[]) {
  await storeExercises([{ ...record, id: 'row', createdAt: 0, name: 'Row', measureType: 'reps' }])
  await storeSessions(sessions)
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const best = () => screen.getByText(/^Best/).parentElement?.textContent
const rows = () =>
  screen
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent).join(' | '))
const choices = () =>
  within(screen.getByRole('group', { name: 'Range' }))
    .getAllByRole('button')
    .map((button) => `${button.textContent}${button.ariaPressed === 'true' ? ' (chosen)' : ''}`)
const figures = () => screen.getAllByRole('figure').map((figure) => figure.ariaLabel)

describe('a Deload week in Progress', () => {
  it('says so in the table, and is not the latest result in the list', async () => {
    await store(session(2, 9), session(4, 9), session(9, 4, { deload: true }))
    const { user } = renderApp('/progress')

    const list = await screen.findByRole('list', { name: 'Exercises' })
    expect(list.textContent).toBe('Row9 reps')
    // Its trend line goes through the two other results alone.
    expect(list.querySelector('polyline')?.getAttribute('points')?.split(' ')).toHaveLength(2)

    await user.click(screen.getByRole('link', { name: /^Row/ }))
    await heading('Row')
    await click(user, 'Show table')
    expect(rows()).toEqual([
      'Date | Reps',
      'Mon, 9 Mar 2026Deload week | 4',
      'Wed, 4 Mar 2026 | 9',
      'Mon, 2 Mar 2026 | 9',
    ])
  })

  it('is shown in the list when there is nothing else', async () => {
    await store(session(2, 4, { deload: true }))
    renderApp('/progress')

    const list = await screen.findByRole('list', { name: 'Exercises' })
    expect(list.textContent).toBe('Row4 reps')
    expect(list.querySelectorAll('polyline')).toHaveLength(1)
  })
})

describe('the ranges of an Exercise', () => {
  it('have no buttons with a single one', async () => {
    await store(session(2, 4, { range: heavy }), session(4, 6))
    renderApp('/progress/row')

    await screen.findByRole('figure', { name: 'Row, best Set per Session' })
    expect(screen.queryByRole('group', { name: 'Range' })).toBeNull()
  })

  it('can be looked at one at a time, the last trained one first', async () => {
    await store(
      session(2, 10, { range: light }),
      session(4, 4, { range: heavy, addedWeight: 5 }),
      session(6, 30),
    )
    const { user } = renderApp('/progress/row')
    await heading('Row')
    expect(choices()).toEqual(['All (chosen)', '1–5 reps', '8–12 reps'])
    expect(best()).toBe('Best30 reps')

    await click(user, '8–12 reps')

    expect(choices()).toEqual(['All', '1–5 reps', '8–12 reps (chosen)'])
    expect(best()).toBe('Best10 reps')
    // Nothing was added with this range.
    await screen.findByRole('figure', { name: 'Row, best Set per Session' })
    expect(figures()).toEqual(['Row, best Set per Session'])
    await click(user, 'Show table')
    expect(rows()).toEqual(['Date | Reps', 'Mon, 2 Mar 2026 | 10'])

    await click(user, '1–5 reps')
    expect(rows()).toEqual(['Date | Reps | Added weight (kg)', 'Wed, 4 Mar 2026 | 4 | 5'])
    await click(user, 'Show chart')
    await screen.findByRole('figure', { name: 'Row, Added weight per Session' })

    await click(user, 'All')
    expect(best()).toBe('Best30 reps')
    await click(user, 'Show table')
    expect(rows()).toHaveLength(4)
  })

  it('follow a Session that is edited, deleted or brought back', async () => {
    await store(session(2, 10, { range: light }), session(4, 4, { range: heavy }))
    const { user } = renderApp('/sessions/day-4/summary')

    const openRow = async () => {
      await user.click(screen.getByRole('link', { name: 'Progress' }))
      await user.click(await screen.findByRole('link', { name: /^Row/ }))
      await heading('Row')
    }
    const openDay4 = async () => {
      await user.click(screen.getByRole('link', { name: 'History' }))
      const sessions = await screen.findByRole('list', { name: 'Sessions' })
      // The newest first.
      await user.click(within(sessions).getAllByRole('link')[0]!)
    }

    // Deleted and brought back.
    await user.click(await screen.findByRole('button', { name: 'Delete session' }))
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    // Undo ends by opening History anew, which would take back a move made before that.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
    const restored = await screen.findByRole('list', { name: 'Sessions' })
    await waitFor(() =>
      expect(document.activeElement).toBe(within(restored).getAllByRole('link')[0]),
    )
    await openRow()
    await screen.findByRole('group', { name: 'Range' })
    expect(choices()).toEqual(['All (chosen)', '1–5 reps', '8–12 reps'])

    // Edited.
    await openDay4()
    const logged = await screen.findByRole('list', { name: 'Logged' })
    await user.click(within(logged).getByRole('link', { name: /Row/ }))
    await heading('Row')
    // The heading comes before the Sets.
    await user.click(await screen.findByRole('button', { name: 'Set 1, 4 reps' }))
    await user.clear(screen.getByRole('textbox', { name: 'Reps' }))
    await user.type(screen.getByRole('textbox', { name: 'Reps' }), '5')
    await click(user, 'Log set')
    // The last Set leads back to the summary. The logging screen shows it before that.
    const corrected = await screen.findByRole('list', { name: 'Logged' })
    expect(corrected.textContent).toContain('5 reps')
    await openRow()
    await click(user, '1–5 reps')
    expect(best()).toBe('Best5 reps')

    // Deleted: one range is left, so there are no buttons.
    await openDay4()
    await user.click(await screen.findByRole('button', { name: 'Delete session' }))
    await heading('History')
    await openRow()
    expect(screen.queryByRole('group', { name: 'Range' })).toBeNull()
    expect(best()).toBe('Best10 reps')
  })
})
