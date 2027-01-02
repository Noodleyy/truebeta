import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { day, measure, storedPictures } from '../../test/pancake.ts'
import { renderApp } from '../../test/renderApp.tsx'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(day(3, 10))
})

const heading = (name: string, level = 1) => screen.findByRole('heading', { level, name })
const angle = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Angle in degrees' })
const save = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Save' }))
const alert = async () => (await screen.findByRole('alert')).textContent
const onTheFloor = () =>
  within(screen.getByRole('list', { name: 'On the floor' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
const rows = () =>
  within(screen.getByRole('list', { name: 'Measurements' }))
    .getAllByRole('link')
    .map((link) => link.textContent)

describe('the Pancake page', () => {
  it('has a short text and "Measure" without a measurement', async () => {
    const { user } = renderApp('/pancake')
    await heading('How deep do you get?', 2)

    await user.click(screen.getByRole('link', { name: 'Measure' }))

    await heading('Measure')
  })

  it('shows the latest, how it compares, and the latest three with a link to all', async () => {
    await measure(day(1, 3), 88)
    await measure(day(3, 1), 61)
    await measure(day(2, 1), 70)
    await measure(day(3, 8), 49, { touchPoints: ['forehead'] })

    const { user } = renderApp('/pancake')

    await heading('How deep you get', 2)
    const latest = screen.getByRole('region', { name: 'Latest measurement' })
    expect(latest.textContent).toContain('49°')
    expect(latest.textContent).toContain('8 March')
    expect(latest.textContent).toContain('Deeper than last time.')
    expect(onTheFloor()).toEqual([
      'Forehead touches',
      'Nose does not touch',
      'Chin does not touch',
      'Chest does not touch',
      'Belly does not touch',
    ])
    expect(rows()).toEqual(['49° · forehead 8 March', '61° 1 March', '70° 1 February'])

    await user.click(screen.getByRole('link', { name: 'All 4 measurements' }))

    await heading('Measurements')
    expect(rows()).toHaveLength(4)
    expect(rows()[3]).toBe('88° 3 January')
  })
})

describe('adding a measurement', () => {
  it('saves an angle, and its page says so and compares it with the one before', async () => {
    await measure(day(3, 1), 61)
    const { user } = renderApp('/pancake')
    await user.click(await screen.findByRole('link', { name: 'Measure' }))
    await heading('Measure')

    await user.type(angle(), '49')
    await save(user)

    await heading('10 March')
    expect(await screen.findByText('Saved')).toBeDefined()
    expect(screen.getByText('12° deeper than last time.')).toBeDefined()

    await user.click(screen.getByRole('link', { name: 'Done' }))

    await heading('Pancake')
    await waitFor(() => expect(rows()[0]).toBe('49° 10 March'))
  })

  it('needs an angle or a Touch point', async () => {
    const { user } = renderApp('/pancake/measure')
    await heading('Measure')

    await save(user)

    expect(await alert()).toBe('Add an angle, or tick what touches the floor.')

    await user.click(screen.getByRole('checkbox', { name: 'Chest' }))
    await save(user)

    await heading('10 March')
    expect(onTheFloor()).toContain('Chest touches')
    // Only Touch points: no angle and no picture.
    expect(screen.queryByText(/°/)).toBeNull()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('takes an angle below 0° with the minus of the keyboard, and shows a real minus', async () => {
    const { user } = renderApp('/pancake/measure')
    await heading('Measure')

    await user.type(angle(), '-12')
    expect(angle().value).toBe('−12')
    await save(user)

    await heading('10 March')
    expect(screen.getByText('−12°')).toBeDefined()
    expect(screen.getByRole('img', { name: 'Drawing of an angle of −12°' })).toBeDefined()
  })

  it('takes an angle above 90°, and moves it in steps of 1°', async () => {
    const { user } = renderApp('/pancake/measure')
    await heading('Measure')

    await user.type(angle(), '104')
    await user.click(screen.getByRole('button', { name: 'Increase angle' }))
    await user.click(screen.getByRole('button', { name: 'Increase angle' }))
    await user.click(screen.getByRole('button', { name: 'Decrease angle' }))
    await save(user)

    await heading('10 March')
    expect(screen.getByText('105°')).toBeDefined()
  })

  it.each(['151', '-46', '4.5', 'flat'])('refuses "%s" as an angle', async (typed) => {
    const { user } = renderApp('/pancake/measure')
    await heading('Measure')

    await user.type(angle(), typed)
    await user.click(screen.getByRole('checkbox', { name: 'Nose' }))
    await save(user)

    expect(await alert()).toBe('Type the angle in whole degrees, from −45° to 150°.')
  })

  it('keeps an earlier date and a note, and compares by date', async () => {
    await measure(day(1, 3), 88)
    await measure(day(3, 1), 40)
    const { user } = renderApp('/pancake/measure')
    await heading('Measure')

    await user.type(angle(), '79')
    await user.clear(screen.getByLabelText('When'))
    await user.type(screen.getByLabelText('When'), '2027-02-02T09:00')
    await user.type(screen.getByRole('textbox', { name: /Note/ }), 'After climbing')
    await save(user)

    await heading('2 February')
    expect(screen.getByText('9° deeper than last time.')).toBeDefined()
    expect(screen.getByText('After climbing')).toBeDefined()
  })

  it('does not take a date in the future', async () => {
    const { user } = renderApp('/pancake/measure')
    await heading('Measure')

    await user.type(angle(), '79')
    await user.clear(screen.getByLabelText('When'))
    await user.type(screen.getByLabelText('When'), '2027-03-11T09:00')
    await save(user)

    expect(await alert()).toBe('The date cannot be in the future.')
  })
})

describe('the page of a measurement', () => {
  it('is corrected on the same screen, and then says "Saved"', async () => {
    const { id } = await measure(day(3, 1), 61, { note: 'Cold', touchPoints: ['nose'] })
    const { user } = renderApp(`/pancake/measurements/${id}`)
    await heading('1 March')
    expect(screen.queryByText('Saved')).toBeNull()

    await user.click(screen.getByRole('link', { name: 'Edit measurement' }))
    await heading('Edit measurement')
    expect(angle().value).toBe('61')
    await user.clear(angle())
    await save(user)

    await heading('1 March')
    expect(await screen.findByText('Saved')).toBeDefined()
    expect(screen.queryByText(/°/)).toBeNull()
    expect(screen.getByText('Cold')).toBeDefined()
  })

  it.each(['/pancake/measurements/gone', '/pancake/measurements/gone/edit'])(
    'leads to the Pancake page from %s, which is not there',
    async (path) => {
      renderApp(path)

      await heading('Pancake')
      expect(window.location.pathname).toBe('/pancake')
    },
  )

  it('is deleted at once, with Undo, which gets the focus', async () => {
    const { id } = await measure(day(3, 1), 61)
    const { user } = renderApp(`/pancake/measurements/${id}`)
    await heading('1 March')

    await user.click(screen.getByRole('button', { name: 'Delete measurement' }))

    await heading('Pancake')
    await heading('How deep do you get?', 2)
    const undo = screen.getByRole('button', { name: 'Undo' })
    await waitFor(() => expect(document.activeElement).toBe(undo))
    expect(screen.getByRole('status').textContent).toBe('Measurement deleted')

    await user.click(undo)

    await heading('How deep you get', 2)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
  })

  it('says what may be left of a photo, and removes the picture once Undo is gone', async () => {
    const picture = { bytes: new Uint8Array([1, 2]).buffer, width: 3, height: 4 }
    const { id } = await measure(day(3, 1), 61, {}, picture)
    const { user } = renderApp(`/pancake/measurements/${id}`)
    await heading('1 March')
    await user.click(screen.getByRole('button', { name: 'Delete measurement' }))

    await heading('Pancake')
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Measurement deleted. Its photo can still be in your gallery and in older backups.',
      ),
    )
    // Kept as long as Undo is there.
    expect(await storedPictures()).toBe(1)

    await user.click(screen.getByRole('link', { name: 'Back' }))

    await heading('Home')
    await waitFor(async () => expect(await storedPictures()).toBe(0))
  })
})
