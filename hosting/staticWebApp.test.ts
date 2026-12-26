import { describe, expect, it } from 'vitest'
import { securityHeaders } from '../security-headers.ts'
import { appConfig, prototypeConfig } from './staticWebApp.ts'

describe('staticwebapp.config.json of the app', () => {
  it('sends the security headers of the live site, and keeps search engines out', () => {
    expect(appConfig().globalHeaders).toMatchObject({
      ...securityHeaders,
      'X-Robots-Tag': 'noindex',
    })
  })

  it('answers an unknown path with index.html', () => {
    expect(appConfig().navigationFallback).toMatchObject({ rewrite: '/index.html' })
  })

  // It would be cached for a year under the name of that file.
  it('does not answer a missing hashed file with index.html', () => {
    expect(appConfig().navigationFallback.exclude).toEqual(['/assets/*'])
  })

  it('caches only the hashed files for long', () => {
    // So index.html, the service worker and the manifests are asked for again every time.
    expect(appConfig().globalHeaders['Cache-Control']).toBe('no-cache')
    expect(appConfig().routes).toEqual([
      {
        route: '/assets/*',
        headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
      },
    ])
  })
})

describe('staticwebapp.config.json of a prototype', () => {
  it('lets its inline scripts run, and keeps search engines out', () => {
    const { 'Content-Security-Policy': csp, ...others } = securityHeaders
    expect(csp).toBeDefined()
    expect(prototypeConfig().globalHeaders).toEqual({
      ...others,
      'X-Robots-Tag': 'noindex',
      'Cache-Control': 'no-cache',
    })
  })
})
