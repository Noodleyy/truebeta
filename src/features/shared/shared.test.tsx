import { act, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Exercise } from '../../data/exercises.ts'
import type { Routine } from '../../data/routines.ts'
import { createRoutine } from '../../data/routines.ts'
import { makeShareLink } from '../../data/shareLink.ts'
import { renderApp } from '../../test/renderApp.tsx'

const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }

const lever: Exercise = {
  ...stamp,
  id: 'lever',
  name: 'Front lever',
  measureType: 'seconds',
  ladder: [
    { id: 'tuck', name: 'Tuck' },
    { id: 'straddle', name: 'Straddle' },
  ],
}
const pullUp: Exercise = { ...stamp, id: 'pull', name: 'Pull-up', measureType: 'reps' }

const pullDay: Routine = {
  ...stamp,
  id: 'routine',
  name: 'Pull day',
  icon: 'power',
  colour: 2,
  prescriptions: [
    {
      id: '1',
      exerciseId: 'pull',
      sets: { min: 3, max: 4 },
      amount: { min: 5, max: 5 },
      addedWeight: { min: 2.5, max: 5 },
      rest: { min: 90, max: 120 },
      tempo: '3010',
    },
    {
      id: '2',
      exerciseId: 'lever',
      sets: { min: 3, max: 3 },
      amount: { min: 10, max: 10 },
      step: { from: 'tuck', to: 'straddle' },
    },
  ],
}

/** The path, with the data after `#`, of a link to it that works for a week from `today`. */
async function linkTo(routine: Routine, today = new Date()) {
  const { url } = await makeShareLink('/shared', routine, [lever, pullUp], 7, today)
  return url
}

const heading = (name: string, level = 1) => screen.findByRole('heading', { level, name })

describe('A Shared Routine', () => {
  it('shows the whole Routine in order, inside the app', async () => {
    renderApp(await linkTo(pullDay))

    await heading('Shared routine')
    await heading('Pull day', 2)
    const [first, second] = within(screen.getByRole('list', { name: 'Exercises' })).getAllByRole(
      'listitem',
    )
    expect([...first!.children].map((line) => line.textContent)).toEqual([
      'Pull-up',
      '3–4 × 5',
      '+2.5–5 kg · Rest 90–120 s · 3 s down, 1 s up',
    ])
    expect([...second!.children].map((line) => line.textContent)).toEqual([
      'Front lever',
      '3 × 10 s · Tuck–Straddle',
      'Ladder: Tuck → Straddle',
    ])
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeDefined()
    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull()
    expect(document.title).toBe('Shared routine – TrueBeta')
  })

  it('stores nothing', async () => {
    const { user } = renderApp(await linkTo(pullDay))
    await heading('Pull day', 2)

    await user.click(screen.getByRole('link', { name: 'Home' }))

    // Only a Home without any Routine or Session says so.
    expect(await screen.findByText('Everything stays on this device.')).toBeDefined()
  })

  it('makes way for a second link that is opened while it is on screen', async () => {
    renderApp(await linkTo(pullDay))
    await heading('Pull day', 2)
    const second = await linkTo({ ...pullDay, name: 'Leg day', prescriptions: [] })
    const third = await linkTo({ ...pullDay, name: 'Core day' })

    act(() => {
      window.location.hash = third.slice(third.indexOf('#'))
    })

    await heading('Core day', 2)
    expect(screen.queryByRole('heading', { name: 'Pull day' })).toBeNull()

    act(() => {
      window.location.hash = second.slice(second.indexOf('#'))
    })
    await heading('This link is not complete')
    expect(screen.queryByRole('heading', { name: 'Core day' })).toBeNull()
  })
})

describe('A link that does not work', () => {
  it.each([
    ['damaged', '/shared#1-eJwnonsensez'],
    ['cut off', '/shared#1-eJw'],
    ['empty', '/shared'],
    ['nonsense', '/shared#hello'],
  ])('says that a %s one is not complete, and leads Home', async (_, path) => {
    const { user } = renderApp(path)

    await heading('This link is not complete')
    expect(
      screen.getByText('A part of it is missing. Copy the whole link again, or ask for a new one.'),
    ).toBeDefined()

    await user.click(screen.getByRole('link', { name: 'Go to Home' }))
    await heading('Home')
  })

  it('says that an expired one has expired, and shows nothing of it', async () => {
    renderApp(await linkTo(pullDay, new Date(2020, 0, 1)))

    await heading('This link has expired')
    expect(screen.getByText('Ask the person who sent it for a new one.')).toBeDefined()
    expect(screen.getByRole('link', { name: 'Go to Home' })).toBeDefined()
    expect(screen.queryByText(/Pull/)).toBeNull()
  })
})

describe('Someone who uses TrueBeta somewhere else', () => {
  const elsewhere = 'Already use TrueBeta somewhere else? Copy the link and paste it there.'
  const copyButton = () => screen.queryByRole('button', { name: 'Copy link' })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('can copy the link on a device without data', async () => {
    const { user } = renderApp(await linkTo(pullDay))
    await heading('Pull day', 2)
    expect(screen.getByText(elsewhere)).toBeDefined()

    await user.click(copyButton()!)

    await screen.findByRole('button', { name: 'Copied' })
    expect(screen.getByRole('status').textContent).toBe('Link copied')
    expect(await navigator.clipboard.readText()).toBe(window.location.href)
  })

  it('reads that copying did not work', async () => {
    const { user } = renderApp(await linkTo(pullDay))
    await heading('Pull day', 2)
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('refused'))

    await user.click(copyButton()!)

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The link was not copied. Try again.',
    )
  })

  it('is not asked on a device with data', async () => {
    await createRoutine({ name: 'Core', icon: 'power', colour: 1, prescriptions: [] })
    renderApp(await linkTo(pullDay))

    await heading('Pull day', 2)
    expect(screen.queryByText(elsewhere)).toBeNull()
    expect(copyButton()).toBeNull()
  })

  it('is not asked in the installed app', async () => {
    const others = window.matchMedia.bind(window)
    vi.stubGlobal('matchMedia', (query: string) =>
      query === '(display-mode: standalone)' ? { matches: true } : others(query),
    )
    renderApp(await linkTo(pullDay))

    await heading('Pull day', 2)
    expect(screen.queryByText(elsewhere)).toBeNull()
  })
})
