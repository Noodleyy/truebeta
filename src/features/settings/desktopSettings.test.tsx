import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import packageJson from '../../../package.json' with { type: 'json' }
import sample from '../../test/fixtures/export-v1.json' with { type: 'json' }
import { renderApp } from '../../test/renderApp.tsx'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const about = () => screen.queryByRole('region', { name: 'About this app' })
const aboutLink = () => screen.queryByRole('link', { name: 'About this app' })
const back = () => screen.queryByRole('link', { name: 'Back' })

async function settings() {
  const app = renderApp('/settings', { desktop: true })
  await heading('Settings')
  return app
}

describe('Settings on desktop', () => {
  it('shows the text of About this app beside the settings, with the version below it', async () => {
    await settings()

    const text = about()!
    expect(within(text).getByRole('heading', { level: 2, name: 'About this app' })).toBeDefined()
    expect(within(text).getByText(/tracker for climbing-related training/i)).toBeDefined()
    expect(within(text).getByText(/make a backup\./i)).toBeDefined()
    expect(text.textContent?.endsWith(`TrueBeta ${packageJson.version}`)).toBe(true)
    // Once, and not also at the end of the settings.
    expect(screen.getAllByText(`TrueBeta ${packageJson.version}`)).toHaveLength(1)
  })

  it('has no link to About and no back button, one main and the headings in order', async () => {
    await settings()

    expect(aboutLink()).toBeNull()
    expect(back()).toBeNull()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(
      screen.getAllByRole('heading').map((each) => `${each.tagName} ${each.textContent}`),
    ).toEqual(['H1 Settings', 'H2 Appearance', 'H2 About this app'])
    expect(document.title).toBe('Settings – TrueBeta')
  })

  it('keeps About this app as a screen of its own', async () => {
    const { user } = renderApp('/settings/about', { desktop: true })
    await heading('About this app')
    expect(screen.getByText(`Version ${packageJson.version}`)).toBeDefined()
    const sidebar = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(sidebar.getByRole('link', { name: 'Settings', current: 'page' })).toBeDefined()

    await user.click(back()!)

    await heading('Settings')
  })

  it('keeps an open backup across 1024 px', async () => {
    const { user, resize } = await settings()
    const file = new File([JSON.stringify(sample)], 'backup.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Backup file'), file)
    const dialog = await screen.findByRole('dialog', { name: 'Open backup' })

    resize(false)

    expect(screen.getByRole('dialog', { name: 'Open backup' })).toBe(dialog)
    expect(about()).toBeNull()
    expect(aboutLink()).not.toBeNull()
    expect(back()).not.toBeNull()

    resize(true)

    expect(screen.getByRole('dialog', { name: 'Open backup' })).toBe(dialog)
    expect(about()).not.toBeNull()
  })
})
