import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { move } from '../data/move.ts'
import { ReorderList } from './ReorderList.tsx'

const steps = ['Tuck', 'Straddle', 'Full'].map((name) => ({ id: name, name }))

function List({ onMove }: { onMove?: () => void }) {
  const [items, setItems] = useState(steps)
  return (
    <ReorderList
      label="Steps"
      items={items}
      onMove={(moved, target, position) => {
        onMove?.()
        setItems((current) => move(current, moved, target, position))
      }}
    />
  )
}

const order = () =>
  screen.getAllByRole('listitem').map((row) => row.getAttribute('aria-label') ?? '')
const handle = (name: string) => screen.getByRole('button', { name: `Move ${name}` })
const button = (name: 'Move up' | 'Move down') => screen.getByRole('button', { name })
const buttons = () => screen.queryAllByRole('button', { name: /^Move (up|down)$/ })

/** Whether the Escape was taken, so that a dialog around the list stays open. */
function escape() {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  act(() => void document.activeElement!.dispatchEvent(event))
  return event.defaultPrevented
}

describe('a list to put in order', () => {
  it('opens "Move up" and "Move down" for one row at a time, and closes them again', async () => {
    const user = userEvent.setup()
    render(<List />)
    expect(buttons()).toEqual([])
    expect(handle('Tuck').getAttribute('aria-expanded')).toBe('false')

    await user.click(handle('Tuck'))
    expect(handle('Tuck').getAttribute('aria-expanded')).toBe('true')
    expect(buttons()).toHaveLength(2)

    await user.click(handle('Full'))
    expect(handle('Tuck').getAttribute('aria-expanded')).toBe('false')
    expect(handle('Full').getAttribute('aria-expanded')).toBe('true')
    expect(buttons()).toHaveLength(2)

    await user.click(handle('Full'))
    expect(buttons()).toEqual([])
  })

  it('moves a row by click, keeps the buttons and the focus, and says the new place', async () => {
    const user = userEvent.setup()
    render(<List />)
    await user.click(handle('Tuck'))

    await user.click(button('Move down'))
    expect(order()).toEqual(['Straddle', 'Tuck', 'Full'])
    expect(screen.getByText('Tuck, 2 of 3')).toBeTruthy()
    expect(document.activeElement).toBe(button('Move down'))
    expect(handle('Tuck').getAttribute('aria-expanded')).toBe('true')

    await user.click(button('Move down'))
    expect(order()).toEqual(['Straddle', 'Full', 'Tuck'])
    expect(screen.getByText('Tuck, 3 of 3')).toBeTruthy()
    expect(document.activeElement).toBe(button('Move down'))
  })

  it('has no further place at the ends, and does nothing there', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn()
    render(<List onMove={onMove} />)

    await user.click(handle('Tuck'))
    expect(button('Move up').getAttribute('aria-disabled')).toBe('true')
    expect(button('Move down').getAttribute('aria-disabled')).toBe('false')
    await user.click(button('Move up'))
    expect(onMove).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(button('Move up'))

    await user.click(handle('Full'))
    expect(button('Move down').getAttribute('aria-disabled')).toBe('true')
    await user.click(button('Move down'))
    expect(onMove).not.toHaveBeenCalled()
  })

  it('works with the keyboard', async () => {
    const user = userEvent.setup()
    render(<List />)
    handle('Full').focus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(document.activeElement).toBe(button('Move up'))
    await user.keyboard('{Enter}{Enter}')
    expect(order()).toEqual(['Full', 'Tuck', 'Straddle'])
    expect(document.activeElement).toBe(button('Move up'))
  })

  it('closes the buttons on Escape, and takes it from a sheet around the list', async () => {
    const user = userEvent.setup()
    render(<List />)
    await user.click(handle('Full'))
    await user.click(button('Move up'))

    expect(escape()).toBe(true)
    expect(buttons()).toEqual([])
    expect(document.activeElement).toBe(handle('Full'))
    expect(escape()).toBe(false)
  })

  it('goes back to the stored order when storing fails', async () => {
    const user = userEvent.setup()
    render(<ReorderList label="Steps" items={steps} onMove={() => Promise.resolve(false)} />)
    await user.click(handle('Tuck'))
    await user.click(button('Move down'))

    await vi.waitFor(() => expect(order()).toEqual(['Tuck', 'Straddle', 'Full']))
    expect(screen.queryByText('Tuck, 2 of 3')).toBeNull()
  })
})
