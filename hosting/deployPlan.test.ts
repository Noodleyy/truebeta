import { describe, expect, it } from 'vitest'
import { deployPlan } from './deployPlan.ts'

describe('npm run deploy:dev', () => {
  it('deploys the app to the try-out environment', () => {
    expect(deployPlan([])).toEqual({ environment: 'tryout' })
  })

  it('deploys to another preview when given a name', () => {
    expect(deployPlan(['ticket28'])).toEqual({ environment: 'ticket28' })
  })

  it.each(['production', 'prod', 'default', 'Production', 'PROD'])(
    'cannot deploy to the dev site as "%s"',
    (name) => {
      expect(() => deployPlan([name])).toThrow(/dev site|lowercase/)
    },
  )

  it.each(['', ' ', 'my-preview', 'a'.repeat(17)])('refuses the name "%s"', (name) => {
    expect(() => deployPlan([name])).toThrow('lowercase letters and digits')
  })

  it('puts a prototype on a preview of its own', () => {
    expect(deployPlan(['p28', '--html', 'prototypes/28-x/index.html'])).toEqual({
      environment: 'p28',
      html: 'prototypes/28-x/index.html',
    })
  })

  // The app's service worker would keep answering on that address.
  it.each([[['--html', 'a.html']], [['tryout', '--html', 'a.html']]])(
    'keeps prototypes off the try-out environment (%j)',
    (args) => {
      expect(() => deployPlan(args)).toThrow('a name of its own')
    },
  )

  it.each([[['a', 'b']], [['--env', 'production']], [['p28', '--html']]])('refuses %j', (args) => {
    expect(() => deployPlan(args)).toThrow('Usage')
  })
})
