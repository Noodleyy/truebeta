import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from './test/renderApp.tsx'

const heading = (name: string) => screen.getByRole('heading', { level: 1, name })
const tab = (name: string) => screen.getByRole('link', { name })

describe('app shell', () => {
  it.each([
    ['/', 'Home'],
    ['/history', 'History'],
    ['/progress', 'Progress'],
  ])('opens %s as %s', (path, name) => {
    renderApp(path)

    expect(heading(name)).toBeDefined()
    expect(tab(name).getAttribute('aria-current')).toBe('page')
    expect(document.title).toBe(`${name} – Training Tracker`)
  })

  it('switches screens through the tabs, with its own URL for each', async () => {
    const { user } = renderApp('/')

    await user.click(tab('Progress'))

    expect(heading('Progress')).toBeDefined()
    expect(window.location.pathname).toBe('/progress')
  })

  it('works with the keyboard alone', async () => {
    const { user } = renderApp('/')

    await user.tab()
    await user.tab()
    await user.keyboard('{Enter}')

    expect(heading('History')).toBeDefined()
  })

  it('marks the active tab with more than colour', () => {
    renderApp('/history')

    const markIn = (name: string) => within(tab(name)).queryByTestId('active-tab-mark')
    expect(markIn('History')).not.toBeNull()
    expect(markIn('Home')).toBeNull()
    expect(markIn('Progress')).toBeNull()
  })

  it('sends an unknown URL to Home', () => {
    renderApp('/nothing-here')

    expect(heading('Home')).toBeDefined()
    expect(window.location.pathname).toBe('/')
  })
})
