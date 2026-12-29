import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { claim, release, type Holder } from './claims.ts'
import type { Address } from './deployPlan.ts'

let folder = ''
let file = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'truebeta-claims-'))
  file = join(folder, 'claims.json')
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const hours = 60 * 60 * 1000
const start = Date.UTC(2026, 0, 1)
const work = (branch: string, folder = `D:/${branch}`): Holder => ({ branch, folder })
const a = work('feat/a')
const b = work('feat/b')
const c = work('feat/c')
const d = work('feat/d')

/** `hour` counts from the start of the test's day. */
const deploy = (holder: Holder, hour: number, target?: Address, force = false) =>
  claim(file, { holder, now: start + hour * hours, force, ...(target && { target }) })

describe('picking a preview', () => {
  it('takes an empty one', () => {
    expect(deploy(a, 0).address).toBe('preview1')
    expect(deploy(b, 0).address).toBe('preview2')
    expect(deploy(c, 0).address).toBe('preview3')
  })

  it('stays on the one this work holds', () => {
    deploy(a, 0, 'preview2')
    expect(deploy(a, 1).address).toBe('preview2')
  })

  it('takes the unclaimed one deployed longest ago when none is empty', () => {
    deploy(a, 1, 'preview1')
    deploy(b, 0, 'preview2')
    deploy(c, 2, 'preview3')
    expect(deploy(d, 10).address).toBe('preview2')
  })

  it('takes an empty one before one whose claim ran out', () => {
    deploy(a, 0, 'preview1')
    expect(deploy(b, 10).address).toBe('preview2')
  })

  it('takes the longest ago among the unclaimed, not among all', () => {
    deploy(a, 0, 'preview1')
    deploy(b, 3, 'preview2')
    deploy(c, 2, 'preview3')
    deploy(a, 3, 'preview1')
    expect(deploy(d, 6.5).address).toBe('preview3')
  })

  it('never picks proto', () => {
    deploy(a, 0)
    deploy(b, 0)
    deploy(c, 0)
    expect(() => deploy(d, 1)).toThrow()
  })

  it('refuses when all three are claimed, and says by whom and until when', () => {
    deploy(a, 0)
    deploy(b, 0)
    deploy(c, 0)
    expect(() => deploy(d, 1)).toThrow(
      /preview1 .*feat\/a.*until.*\n.*preview2 .*feat\/b.*\n.*preview3 .*feat\/c/,
    )
  })
})

describe('a claim', () => {
  it('refuses others for 4 hours, naming the branch and the end', () => {
    deploy(a, 0, 'preview1')
    const end = new Date(start + 4 * hours).toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
    expect(() => deploy(b, 3.9, 'preview1')).toThrow(`preview1 is claimed by feat/a until ${end}`)
    expect(deploy(b, 4, 'preview1').address).toBe('preview1')
  })

  it('restarts when its holder deploys again', () => {
    deploy(a, 0, 'preview1')
    deploy(a, 3, 'preview1')
    expect(() => deploy(b, 6, 'preview1')).toThrow('claimed by feat/a')
  })

  it.each([
    ['another folder on the same branch', work('feat/a', 'D:/elsewhere')],
    ['another branch in the same folder', work('feat/x', 'D:/feat/a')],
  ])('is not held by %s', (_, other) => {
    deploy(a, 0, 'preview1')
    expect(() => deploy(other, 1, 'preview1')).toThrow('claimed by')
    expect(deploy(other, 1).address).toBe('preview2')
  })

  it('covers proto too', () => {
    deploy(a, 0, 'proto')
    expect(() => deploy(b, 1, 'proto')).toThrow('proto is claimed by feat/a')
  })

  it('gives way to --force, and is then the new holder’s', () => {
    deploy(a, 0, 'preview1')
    expect(deploy(b, 1, 'preview1', true).replaced).toBe('feat/a')
    expect(() => deploy(a, 2, 'preview1')).toThrow('claimed by feat/b')
  })

  it('ends early when released', () => {
    deploy(a, 0, 'preview1')
    expect(release(file, 'preview1', start + hours)).toBe('feat/a')
    expect(deploy(b, 1, 'preview1').address).toBe('preview1')
  })

  it('says so when there was nothing to release', () => {
    expect(release(file, 'proto', start)).toBeUndefined()
    deploy(a, 0, 'preview1')
    expect(release(file, 'preview1', start + 5 * hours)).toBeUndefined()
  })

  it('does not make a released address empty again', () => {
    deploy(a, 0, 'preview1')
    release(file, 'preview1', start)
    expect(deploy(b, 1).address).toBe('preview2')
  })
})

describe('the branch a deploy replaced', () => {
  it('is named when another branch was there', () => {
    deploy(a, 0, 'preview1')
    expect(deploy(b, 5, 'preview1').replaced).toBe('feat/a')
  })

  it('is not named for an empty address or the same branch', () => {
    expect(deploy(a, 0, 'preview1').replaced).toBeUndefined()
    expect(deploy(a, 1, 'preview1').replaced).toBeUndefined()
  })
})

describe('a deploy that failed', () => {
  it('leaves the address as it was', () => {
    deploy(a, 0, 'preview1')
    deploy(b, 5, 'preview1').undo()
    expect(deploy(c, 6, 'preview1').replaced).toBe('feat/a')
  })

  it('leaves an empty address empty', () => {
    deploy(a, 0).undo()
    expect(deploy(b, 0).address).toBe('preview1')
  })

  it('does not undo a later claim', () => {
    const first = deploy(a, 0, 'preview1')
    deploy(a, 1, 'preview1')
    first.undo()
    expect(() => deploy(b, 2, 'preview1')).toThrow('claimed by feat/a')
  })
})

describe('the claims file', () => {
  it('gives deploys started at once an address each', async () => {
    const module = pathToFileURL(join(import.meta.dirname, 'claims.ts')).href
    const script = (branch: string) => `
      const { claim } = await import(${JSON.stringify(module)})
      const holder = { branch: '${branch}', folder: '${branch}' }
      console.log(claim(${JSON.stringify(file)}, { holder, now: Date.now(), force: false }).address)`
    const runs = await Promise.all(
      ['a', 'b', 'c'].map((branch) =>
        promisify(execFile)(process.execPath, ['--input-type=module', '-e', script(branch)]),
      ),
    )
    expect(runs.map((run) => run.stdout.trim()).sort()).toEqual([
      'preview1',
      'preview2',
      'preview3',
    ])
  })

  it('says which folder to delete when a lock was left behind', () => {
    mkdirSync(`${file}.lock`)
    expect(() => claim(file, { holder: a, now: start, force: false, lockWait: 50 })).toThrow(
      `${file}.lock`,
    )
  })

  it('is not overwritten when it cannot be read', () => {
    writeFileSync(file, 'not json')
    expect(() => deploy(a, 0)).toThrow(file)
  })
})
