import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'

// Every button that shows only an icon tells its name in a tooltip (docs/ui.md). Hover and touch
// are what a browser does: e2e/desktop-tooltips.spec.ts.

const tooltip = () => screen.queryByRole('tooltip')

/** A mouse that comes from elsewhere on the page, which is how React Aria knows it is one. */
async function moveMouseTo(user: ReturnType<typeof renderApp>['user'], element: Element) {
  await user.hover(document.body)
  await user.hover(element)
}

describe('a button that shows only an icon', () => {
  // First: a tooltip that follows soon on another one has no delay.
  it('shows its name after a mouse rests on it', async () => {
    const { user } = renderApp('/settings')

    await moveMouseTo(user, await screen.findByRole('link', { name: 'Back' }))

    expect(tooltip()).toBeNull()
    expect((await screen.findByRole('tooltip')).textContent).toBe('Back')
  })

  it('shows its name at once when the keyboard reaches it, until Escape', async () => {
    const { user } = renderApp('/routines/new', { desktop: true })
    const button = await screen.findByRole('button', { name: 'Icon and colour' })

    while (document.activeElement !== button) await user.tab()

    expect(tooltip()?.textContent).toBe('Icon and colour')
    expect(button.getAttribute('aria-describedby')).toBe(tooltip()?.id)
    await user.keyboard('{Escape}')
    expect(tooltip()).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('shows none when its word stands beside the icon', async () => {
    const { user, resize } = renderApp('/routines/new', { desktop: true })
    const back = await screen.findByRole('link', { name: 'Back' })

    while (document.activeElement !== back) await user.tab()
    expect(tooltip()).toBeNull()

    // Below 1024 px the word goes, and the same button stays.
    resize(false)
    await user.tab({ shift: true })
    await user.tab()
    expect(document.activeElement).toBe(back)
    expect(tooltip()?.textContent).toBe('Back')
  })

  it('names the handle that drags a row, as a screen reader does', async () => {
    const { user } = renderApp('/routines/new')
    await user.click(await screen.findByRole('button', { name: 'Add exercise' }))
    await user.type(screen.getByRole('textbox', { name: 'New exercise' }), 'Pull-up')
    await user.click(screen.getByRole('button', { name: 'Create exercise' }))
    const handle = await screen.findByRole('button', { name: 'Drag Pull-up' })

    // No mouse here: React Aria lets it through the handle, to drag the row itself.
    handle.closest<HTMLElement>('[role=row]')?.focus()
    while (document.activeElement !== handle) await user.keyboard('{ArrowRight}')

    expect((await screen.findByRole('tooltip')).textContent).toBe('Drag Pull-up')
  })

  it('inside a dialog keeps the dialog open on the Escape that closes the tooltip', async () => {
    const { user } = renderApp('/routines/new')
    const opener = await screen.findByRole('button', { name: 'Add exercise' })
    opener.focus()
    await user.keyboard('{Enter}')
    const dialog = await screen.findByRole('dialog', { name: 'Add exercise' })
    const close = screen.getByRole('button', { name: 'Close' })
    while (document.activeElement !== close) await user.tab()
    // In the dialog: what is outside a modal dialog is inert.
    expect(dialog.contains(screen.getByRole('tooltip'))).toBe(true)

    const escape = () => {
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      close.dispatchEvent(event)
      return event.defaultPrevented
    }

    expect(escape()).toBe(true)
    await waitFor(() => expect(tooltip()).toBeNull())
    expect(escape()).toBe(false)
  })

  it('shows none on the focus that the app places, which Escape would have to get past', async () => {
    const { user } = renderApp('/routines/new')
    const opener = await screen.findByRole('button', { name: 'Add exercise' })
    opener.focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('dialog', { name: 'Add exercise' })

    // As a browser does when it opens the dialog.
    screen.getByRole('button', { name: 'Close' }).focus()

    expect(tooltip()).toBeNull()
  })
})
