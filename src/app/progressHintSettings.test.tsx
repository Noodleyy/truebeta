// What the athlete sets about the Progress hint, and what the summary says of it (#153).
import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { paths } from '../domain-ui/routes.ts'
import { aRow } from '../test/aRow.ts'
import { renderApp } from '../test/renderApp.tsx'
import { storedData } from '../test/storedData.ts'

const button = (name: string | RegExp) => screen.findByRole('button', { name })
const absent = (name: string | RegExp) => screen.queryByRole('button', { name })

const hintsSwitch = () => screen.findByRole('switch', { name: 'Progress hints' })

async function turnHintsOff(user: UserEvent) {
  await user.click(await hintsSwitch())
}

/** Opens the sheet of the Row in the editor of its Routine. */
async function openRow(routineId: string | null) {
  const app = renderApp(paths.routine(routineId!))
  await app.user.click(await button(/^Front lever row/))
  return { ...app, sheet: within(await screen.findByRole('dialog', { name: 'Front lever row' })) }
}

const row = () => screen.getByText('Progress hint').closest('details')!
const folded = () => row().querySelector('summary')!.textContent

describe('the switch in Settings', () => {
  it('is on at first, and stays off once turned off', async () => {
    const first = renderApp('/settings')
    expect((await hintsSwitch()).matches(':checked')).toBe(true)
    await turnHintsOff(first.user)
    first.unmount()

    renderApp('/settings')

    expect((await hintsSwitch()).matches(':checked')).toBe(false)
  })

  it('takes the hint off the logging screen', async () => {
    const session = await aRow()
    const settings = renderApp('/settings')
    await turnHintsOff(settings.user)
    settings.unmount()

    renderApp(paths.session(session.id))
    await button('Log set')
    await screen.findByText(/^Last time/)

    expect(absent('Go to Advanced tuck')).toBeNull()
    expect(screen.queryByText(/^Last 2 times/)).toBeNull()
  })

  it('says so in the row of the editor', async () => {
    const session = await aRow()
    const settings = renderApp('/settings')
    await turnHintsOff(settings.user)
    settings.unmount()

    await openRow(session.routineId)

    expect(folded()).toContain('Off in Settings')
  })
})

describe('the choice in the editor', () => {
  it('shows what is chosen, and opens to three choices that follow the range', async () => {
    const session = await aRow()
    const { user, sheet } = await openRow(session.routineId)
    expect(folded()).toContain('Near the top')

    await user.click(row().querySelector('summary')!)

    expect(
      sheet.getByRole('radio', {
        name: /^Near the top ?Go up after one set of 12 and the others at least 10, twice in a row/,
      }),
    ).toBeDefined()
    expect(
      sheet.getByRole('radio', {
        name: /^Every set at the top ?Go up after 12 in every set, twice in a row/,
      }),
    ).toBeDefined()
    expect(sheet.getByRole('radio', { name: /^Off ?No hints/ })).toBeDefined()

    await user.click(sheet.getByRole('button', { name: 'Increase reps to' }))

    expect(
      sheet.getByRole('radio', { name: /one set of 13 and the others at least 11/ }),
    ).toBeDefined()
  })

  it('is part of the draft', async () => {
    const session = await aRow()
    const { user, sheet } = await openRow(session.routineId)
    await user.click(row().querySelector('summary')!)
    await user.click(sheet.getByRole('radio', { name: /^Off/ }))
    expect(folded()).toContain('Off')
    await user.click(sheet.getByRole('button', { name: 'Done' }))
    expect((await storedData()).routines[0]!.prescriptions[0]!.progressHint).toBeUndefined()

    await user.click(await button('Save routine'))

    await waitFor(async () =>
      expect((await storedData()).routines[0]!.prescriptions[0]!.progressHint).toBe('off'),
    )
  })
})

describe('going up or down by', () => {
  const field = () => screen.queryByRole('textbox', { name: 'Weight to go up or down by' })

  it('is stored at once, and the logging screen follows it', async () => {
    const session = await aRow({ addedWeight: 10 })
    const editor = await openRow(session.routineId)
    const input = field() as HTMLInputElement
    expect(input.value).toBe('2.5')

    await editor.user.clear(input)
    await editor.user.type(input, '1,25')

    await waitFor(async () => expect((await storedData()).exercises[0]!.weightIncrement).toBe(1.25))
    editor.unmount()
    renderApp(paths.session(session.id))
    expect(await button('Go to 11.25 kg')).toBeDefined()
  })

  it('must be above 0', async () => {
    const session = await aRow()
    const { user } = await openRow(session.routineId)

    await user.clear(field()!)
    await user.type(field()!, '0')

    expect(await screen.findByText('Give a weight above 0.')).toBeDefined()
    expect((await storedData()).exercises[0]!.weightIncrement).toBeUndefined()
  })

  it('is there only while the Exercise uses Added weight', async () => {
    const session = await aRow()
    const { user, sheet } = await openRow(session.routineId)

    await user.click(sheet.getByRole('switch', { name: 'Uses added weight' }))

    await waitFor(() => expect(field()).toBeNull())
  })
})

describe('"Next time" on the summary', () => {
  const nextTime = () => screen.queryByRole('list', { name: 'Next time' })

  /** Logs both Sets as suggested, which leads to the summary. */
  async function finish(options: Parameters<typeof aRow>[0] = {}) {
    const session = await aRow(options)
    const app = renderApp(paths.session(session.id))
    await app.user.click(await button('Log set'))
    // The first Set is shown as logged and the second is chosen: one can come before the other.
    await button(/^Set 1, \d/)
    await waitFor(async () =>
      expect((await button(/^Set 2, /)).getAttribute('aria-current')).toBe('true'),
    )
    await app.user.click(await button('Log set'))
    await screen.findByRole('list', { name: 'Logged' })
    return { session, ...app }
  }

  it('has a row for each hint, right after finishing', async () => {
    await finish()

    const list = within(await screen.findByRole('list', { name: 'Next time' }))

    expect(list.getByRole('listitem').textContent).toBe('Front lever rowTuck → Advanced tuck')
    expect(screen.getByText('You choose it when you do this again.')).toBeDefined()
  })

  it('says what the weight goes to', async () => {
    await finish({ addedWeight: 10 })

    expect(await screen.findByText('10 kg → 12.5 kg')).toBeDefined()
  })

  it('is not there without a hint', async () => {
    await finish({ choice: 'off' })

    expect(nextTime()).toBeNull()
  })

  it('is not there after a Session in the Deload week', async () => {
    await finish({ deload: true })

    expect(nextTime()).toBeNull()
  })

  it('is not there with the switch off', async () => {
    const settings = renderApp('/settings')
    await turnHintsOff(settings.user)
    settings.unmount()

    await finish()

    expect(nextTime()).toBeNull()
  })

  it('is not there when opened from History', async () => {
    const { session, unmount } = await finish()
    await screen.findByRole('list', { name: 'Next time' })
    unmount()

    renderApp(paths.summary(session.id))
    await screen.findByRole('list', { name: 'Logged' })

    expect(nextTime()).toBeNull()
  })
})
