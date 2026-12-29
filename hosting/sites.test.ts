import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { azureSite } from './sites.ts'

describe('a build for Azure', () => {
  it.each([
    ['azure-dev', 'TrueBeta Dev'],
    ['azure-preview1', 'TrueBeta Preview 1'],
    ['azure-preview2', 'TrueBeta Preview 2'],
    ['azure-preview3', 'TrueBeta Preview 3'],
  ])('%s installs as %s, with its own icons', (mode, name) => {
    const site = azureSite(mode)
    expect(site?.name).toBe(name)
    for (const icon of ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
      expect(existsSync(join(import.meta.dirname, '..', site!.icons, icon))).toBe(true)
    }
  })

  it.each(['production', 'azure-proto', 'azure-tryout'])('is not made for mode %s', (mode) => {
    expect(azureSite(mode)).toBeUndefined()
  })
})
