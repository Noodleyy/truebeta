import { describe, expect, it } from 'vitest'
import { deployPlan } from './deployPlan.ts'

describe('npm run deploy:dev', () => {
  it('deploys the app to a preview it picks itself', () => {
    expect(deployPlan([])).toEqual({ command: 'deploy', force: false })
  })

  it.each(['preview1', 'preview2', 'preview3'])('deploys to %s when named', (name) => {
    expect(deployPlan([name])).toEqual({ command: 'deploy', target: name, force: false })
  })

  it.each(['dev', 'production', 'prod', 'default', 'Production', 'PROD'])(
    'cannot deploy to the dev site as "%s"',
    (name) => {
      expect(() => deployPlan([name])).toThrow('dev site')
      expect(() => deployPlan([name, '--force'])).toThrow('dev site')
      expect(() => deployPlan(['release', name])).toThrow('dev site')
    },
  )

  it.each(['', 'tryout', 'ticket28', 'preview4', 'Preview1'])('knows no address "%s"', (name) => {
    expect(() => deployPlan([name])).toThrow('preview1, preview2, preview3 or proto')
  })

  it.each([
    [['--html', 'a.html']],
    [['proto', '--html', 'a.html']],
    [['--html', 'a.html', 'proto']],
  ])('puts a prototype on proto (%j)', (args) => {
    expect(deployPlan(args)).toEqual({
      command: 'deploy',
      target: 'proto',
      html: 'a.html',
      force: false,
    })
  })

  it('keeps prototypes off the previews', () => {
    expect(() => deployPlan(['preview1', '--html', 'a.html'])).toThrow('proto only')
  })

  it('keeps the app off proto', () => {
    expect(() => deployPlan(['proto'])).toThrow('--html')
  })

  it.each([[['preview2', '--force']], [['--force', 'preview2']]])(
    'overrides a claim with --force (%j)',
    (args) => {
      expect(deployPlan(args)).toEqual({ command: 'deploy', target: 'preview2', force: true })
    },
  )

  it('does not choose by itself whose claim to override', () => {
    expect(() => deployPlan(['--force'])).toThrow('Name the address')
  })

  it.each(['preview3', 'proto'])('releases %s', (name) => {
    expect(deployPlan(['release', name])).toEqual({ command: 'release', target: name })
  })

  it.each([
    [['preview1', 'preview2']],
    [['--env', 'production']],
    [['--html']],
    [['--html', '--force']],
    [['release']],
    [['release', 'preview1', 'preview2']],
    [['release', 'preview1', '--force']],
  ])('refuses %j', (args) => {
    expect(() => deployPlan(args)).toThrow('Usage')
  })
})
