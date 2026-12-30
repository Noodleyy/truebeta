import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRoutine } from '../../data/routines.ts'
import { makeShareLink } from '../../data/shareLink.ts'
import { paths } from '../../domain-ui/routes.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise } from '../../test/routineSteps.ts'

/** A link to a Routine of one Exercise, made by another address of the app. */
async function linkTo(name: string) {
  const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
  const exercise = { ...stamp, id: 'pull', name: 'Pull-up', measureType: 'reps' as const }
  const routine = {
    ...stamp,
    id: 'routine',
    name,
    icon: 'power' as const,
    colour: 2 as const,
    prescriptions: [
      { id: 'p', exerciseId: 'pull', sets: { min: 3, max: 3 }, amount: { min: 5, max: 5 } },
    ],
  }
  const { url } = await makeShareLink(
    `https://preview.example${paths.shared()}`,
    routine,
    [exercise],
    7,
    new Date(),
  )
  return url
}

const openButton = () => screen.queryByRole('button', { name: 'Paste a shared routine' })
const field = () => screen.getByRole('textbox', { name: 'Link to a shared routine' })
const heading = (name: string, level = 1) => screen.findByRole('heading', { level, name })
const notALink = 'This is not a link to a TrueBeta routine.'

async function openSheet(options?: { desktop: boolean }) {
  const app = renderApp('/routines/new', options)
  await app.user.click(await screen.findByRole('button', { name: 'Paste a shared routine' }))
  const sheet = await screen.findByRole('dialog', { name: 'Paste a link' })
  return { ...app, sheet }
}

/** As after a long press or Ctrl+V. */
async function pasteInField(user: ReturnType<typeof renderApp>['user'], text: string) {
  await user.click(field())
  await user.paste(text)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Pasting a shared routine', () => {
  it.each([
    ['a phone', false],
    ['desktop', true],
  ])('is offered at the top of a new Routine on %s', async (_, desktop) => {
    await openSheet({ desktop })

    expect(
      screen.getByText(
        'Did someone share a routine with you? You see it first, before anything is added.',
      ),
    ).toBeDefined()
    expect(field()).toBeDefined()
  })

  it('is not offered once the new Routine has an Exercise', async () => {
    const { user } = renderApp('/routines/new')
    await screen.findByRole('button', { name: 'Paste a shared routine' })
    await addNewExercise(user, 'Plank', 'Reps')

    await waitFor(() => expect(openButton()).toBeNull())
  })

  it('is not offered in a saved Routine, also without Exercises', async () => {
    const routine = await createRoutine({
      name: 'Empty',
      icon: 'power',
      colour: 2,
      prescriptions: [],
    })
    renderApp(`/routines/${routine.id}`)

    await heading('Edit routine')
    expect(openButton()).toBeNull()
  })

  it('goes to the Shared Routine from a link inside a whole chat message', async () => {
    const { user } = await openSheet()

    await pasteInField(
      user,
      `[10:12] Sam: try this one!\nIt is good: ${await linkTo('Pull day')}.\nSee you Friday`,
    )

    await heading('Shared routine')
    await heading('Pull day', 2)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('takes the first of two links', async () => {
    const { user } = await openSheet()

    await pasteInField(
      user,
      `https://example.com/shared#intro ${await linkTo('First day')} or ${await linkTo('Second day')}`,
    )

    await heading('First day', 2)
  })

  it('takes a link that is cut off to the page that says so', async () => {
    const { user } = await openSheet()

    await pasteInField(user, (await linkTo('Pull day')).slice(0, -9))

    await heading('This link is not complete')
  })

  it.each([
    'See you Friday at the wall',
    'https://example.com/routines#1-abcz',
    'https://preview.example/shared',
    'https://example.com/shared#intro',
  ])('says that "%s" is not a link to a routine', async (text) => {
    const { user } = await openSheet()

    await pasteInField(user, text)

    expect((await screen.findByRole('alert')).textContent).toBe(notALink)
    expect(screen.queryByRole('heading', { name: 'Shared routine' })).toBeNull()
  })

  it('pastes from the clipboard with the Paste button', async () => {
    const { user, sheet } = await openSheet()
    await navigator.clipboard.writeText(`Look: ${await linkTo('Pull day')}`)

    await user.click(within(sheet).getByRole('button', { name: 'Paste' }))

    await heading('Pull day', 2)
  })

  it('says so when the clipboard holds no link, also when it holds no text', async () => {
    const { user, sheet } = await openSheet()
    // As for a picture. The stub of `userEvent` cannot hold an empty text.
    vi.spyOn(navigator.clipboard, 'readText').mockResolvedValue('')

    await user.click(within(sheet).getByRole('button', { name: 'Paste' }))

    expect((await screen.findByRole('alert')).textContent).toBe(notALink)
  })

  it('leaves the field usable when the clipboard is refused', async () => {
    const { user, sheet } = await openSheet()
    const read = vi.spyOn(navigator.clipboard, 'readText').mockRejectedValue(new Error('refused'))

    await user.click(within(sheet).getByRole('button', { name: 'Paste' }))

    expect(read).toHaveBeenCalled()
    expect(screen.queryByRole('alert')).toBeNull()
    await pasteInField(user, await linkTo('Pull day'))
    await heading('Pull day', 2)
  })

  it('has no Paste button where the browser cannot read the clipboard', async () => {
    const app = renderApp('/routines/new')
    // After `userEvent` has put its clipboard in place.
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({} as Clipboard)

    await app.user.click(await screen.findByRole('button', { name: 'Paste a shared routine' }))

    const sheet = await screen.findByRole('dialog', { name: 'Paste a link' })
    expect(within(sheet).queryByRole('button', { name: 'Paste' })).toBeNull()
    expect(field()).toBeDefined()
  })
})
