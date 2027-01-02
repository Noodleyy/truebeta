import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'
import { changePlans, clearStored, storeExercises, storedPlanData } from '../test/builtInPlans.ts'

const heading = (name: string, level = 1) => screen.findByRole('heading', { level, name })
const cards = () => screen.queryByRole('list', { name: 'Training plans' })
const card = (name: RegExp) => screen.findByRole('link', { name })
const row = (category: string) => screen.findByRole('button', { name: new RegExp(`^${category} `) })
const addPlan = () => screen.findByRole('button', { name: 'Add plan' })
const added = (name: string) => screen.findByText(`“${name}” is added to your routines.`)

const hypertrophy = '/plans/built-in/front-lever-hypertrophy'
const skill = '/plans/built-in/front-lever-skill'

const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }

afterEach(async () => {
  vi.restoreAllMocks()
  await clearStored()
})

describe('Training plans on Home', () => {
  it('shows a card per plan below the hologram, above "Open backup"', async () => {
    renderApp()

    const first = await card(/^Front lever hypertrophy 6 weeks · 4 workouts a week/)
    await card(/^Front lever skill 5 weeks · 4 workouts a week/)
    const follows = (a: Element, b: Element) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(screen.getByRole('link', { name: /Your first routine/ }), first)).toBe(true)
    expect(follows(first, screen.getByRole('button', { name: 'Open backup' }))).toBe(true)
  })

  it('drops the card of a plan that was added, and keeps the heading for the pancake', async () => {
    const { user } = renderApp()

    await user.click(await card(/^Front lever hypertrophy/))
    await user.click(await addPlan())
    await added('Front lever hypertrophy')
    await vi.waitFor(() =>
      expect(screen.queryByRole('link', { name: /^Front lever hypertrophy 6 weeks/ })).toBeNull(),
    )

    await user.click(await card(/^Front lever skill 5 weeks/))
    await user.click(await addPlan())
    await added('Front lever skill')
    // The way to the pancake stays, and with it the heading.
    await vi.waitFor(() =>
      expect(
        within(cards()!)
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual(['Pancake Measure how deep you get, or make a plan']),
    )
    expect(screen.getByRole('heading', { name: 'Training plans' })).toBeDefined()
  })

  it('offers a plan again that is Archived', async () => {
    const { user } = renderApp(hypertrophy)
    await user.click(await addPlan())
    await added('Front lever hypertrophy')

    await changePlans({ archived: true })

    await card(/^Front lever hypertrophy 6 weeks/)
  })
})

describe('The page of a Built-in plan', () => {
  it('shows the text, the credit with both links and a row per category', async () => {
    renderApp(hypertrophy)

    await heading('Front lever hypertrophy')
    expect(screen.getByText(/Build the pulling muscles/)).toBeDefined()
    expect(screen.getByRole('link', { name: 'Video' }).getAttribute('href')).toBe(
      'https://youtu.be/rx0vr-teG7M',
    )
    expect(screen.getByRole('link', { name: 'Article' })).toBeDefined()
    const rows = within(screen.getByRole('list', { name: 'Your exercises' }))
    expect(rows.getAllByRole('button').map((each) => each.textContent)).toEqual([
      'Unsupported static Front lever hold · Tuck',
      'Supported static Front lever lean',
      'Straight arm dynamic Front lever pull · Tuck',
      'Bent arm dynamic Front lever row · Tuck',
      'Vertical pull Pull-up',
      'Horizontal pull Bodyweight row · Incline',
    ])
  })

  it('takes another Exercise and step in a sheet, and gives the focus back', async () => {
    await storeExercises([
      { ...stamp, id: 'chin', name: 'Chin-up', measureType: 'reps' },
      { ...stamp, id: 'pull', name: 'Pull-up', measureType: 'reps', archived: true },
    ])
    const { user } = renderApp(hypertrophy)

    const vertical = await row('Vertical pull')
    await user.click(vertical)
    const sheet = within(screen.getByRole('dialog', { name: 'Vertical pull' }))
    expect(sheet.getByRole('radio', { name: /Pull-up.*Comes back.*Yours/ })).toBeDefined()
    expect(sheet.getByText('Pick one you can do for 8 to 12 reps in every set.')).toBeDefined()
    await user.click(sheet.getByRole('button', { name: 'Use another exercise of mine' }))
    const chinUp = sheet.getByRole('radio', { name: 'Chin-up' })
    expect(document.activeElement).toBe(chinUp)
    await user.click(chinUp)
    await user.click(sheet.getByRole('button', { name: 'Done' }))

    await vi.waitFor(() => expect(document.activeElement).toBe(vertical))
    expect(vertical.textContent).toBe('Vertical pull Chin-up')

    await user.click(await row('Supported static'))
    const lean = within(screen.getByRole('dialog', { name: 'Supported static' }))
    expect(lean.getByRole('radio', { name: /On a low bar or rings\./ })).toBeDefined()
    await user.click(lean.getByRole('button', { name: 'Done' }))

    await user.click(await row('Unsupported static'))
    const steps = within(screen.getByRole('dialog', { name: 'Unsupported static' }))
    expect(
      steps.getByRole('group', {
        name: 'Pick a step you can hold for 3 to 10 seconds in every set.',
      }),
    ).toBeDefined()
    await user.click(steps.getByRole('radio', { name: 'Straddle' }))
    await user.click(steps.getByRole('button', { name: 'Close' }))
    expect((await row('Unsupported static')).textContent).toBe(
      'Unsupported static Front lever hold · Straddle',
    )

    await user.click(await addPlan())
    await added('Front lever hypertrophy')
    const { exercises, routines } = await storedPlanData()
    const used = routines.flatMap((each) => each.prescriptions).map((each) => each.exerciseId)
    expect(used).toContain('chin')
    expect(used).not.toContain('pull')
    const hold = exercises.find((each) => each.name === 'Front lever hold')!
    const straddle = hold.ladder!.find((each) => each.name === 'Straddle')!
    expect(routines[0]!.prescriptions[0]!.step).toEqual({ from: straddle.id, to: straddle.id })
  })

  it('is added without choosing anything, starts week 1 and is not behind Back', async () => {
    const { user } = renderApp()
    await user.click(await card(/^Front lever hypertrophy/))

    await user.click(await addPlan())

    await added('Front lever hypertrophy')
    const { plans, cycles } = await storedPlanData()
    expect(cycles.map((each) => [each.planId, each.choice.week])).toEqual([[plans[0]!.id, 1]])
    window.history.back()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/'))
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Add plan' })).toBeNull())
  })

  it('starts no second Cycle while another Plan has a running one', async () => {
    const { user } = renderApp(hypertrophy)
    await user.click(await addPlan())
    await added('Front lever hypertrophy')

    await user.click(await card(/^Front lever skill 5 weeks/))
    await user.click(await addPlan())
    await added('Front lever skill')

    expect((await storedPlanData()).cycles).toHaveLength(1)
  })

  it('leads to the Plan of an athlete who has it, during a Cycle', async () => {
    const first = renderApp(hypertrophy)
    await first.user.click(await addPlan())
    await added('Front lever hypertrophy')
    first.unmount()

    const { user } = renderApp(hypertrophy)

    await screen.findByText('You already have this plan.')
    expect(screen.getByText(/^You are in week 1 of 6\./)).toBeDefined()
    const { plans } = await storedPlanData()
    expect(screen.getByRole('link', { name: 'Go to your plan' }).getAttribute('href')).toBe(
      `/plans/${plans[0]!.id}`,
    )
    expect(screen.queryByRole('button', { name: 'Add plan' })).toBeNull()
    await user.click(screen.getByRole('link', { name: 'Go to your plan' }))
    await screen.findByRole('list', { name: 'Weeks of the plan' })
  })

  it('starts a new cycle or adds it a second time without a running one', async () => {
    const first = renderApp(skill)
    await first.user.click(await addPlan())
    await added('Front lever skill')
    first.unmount()
    await changePlans({}, { ended: 'stopped' })

    const { user } = renderApp(skill)
    await screen.findByText('You already have this plan.')
    await user.click(screen.getByRole('button', { name: 'Add it a second time' }))
    const firstRow = await row('Unsupported static')
    await vi.waitFor(() => expect(document.activeElement).toBe(firstRow))
    await user.click(await addPlan())

    await added('Front lever skill (2)')
    expect((await storedPlanData()).cycles).toHaveLength(2)
  })

  it('starts a new cycle of the Plan', async () => {
    const first = renderApp(skill)
    await first.user.click(await addPlan())
    await added('Front lever skill')
    first.unmount()
    await changePlans({}, { ended: 'stopped' })

    const { user } = renderApp(skill)
    await user.click(await screen.findByRole('button', { name: 'Start a new cycle' }))

    await heading('Home')
    await vi.waitFor(async () => expect((await storedPlanData()).cycles).toHaveLength(2))
    expect((await storedPlanData()).plans).toHaveLength(1)
  })

  it('stays with a message when the device is full', async () => {
    const { user } = renderApp(hypertrophy)
    const button = await addPlan()
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })

    await user.click(button)

    expect((await screen.findByRole('alert')).textContent).toMatch(/your device is full/i)
    await heading('Front lever hypertrophy')
    expect((await storedPlanData()).plans).toEqual([])
  })

  it('leads to Home for a plan that the app does not have', async () => {
    renderApp('/plans/built-in/pancake')

    await heading('Home')
  })
})

describe('About this app', () => {
  it('names whom the plans come from, once', async () => {
    renderApp('/settings/about')

    await screen.findByText('Based on the front lever program by Doctor Yaad.')
    expect(screen.getAllByRole('link', { name: 'Video' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Article' })).toBeDefined()
  })
})
