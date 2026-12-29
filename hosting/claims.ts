// Who holds which address, in one file that every worktree on the PC shares (docs/deployment.md).
import { mkdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from 'node:fs'
import { previews, type Address } from './deployPlan.ts'

export type Holder = { branch: string; folder: string }
/** `claimedUntil` is 0 once released: the address still holds what was deployed. */
type Claim = Holder & { deployedAt: number; claimedUntil: number }
type Claims = Partial<Record<Address, Claim>>

const claimTime = 4 * 60 * 60 * 1000

type ClaimRequest = {
  holder: Holder
  now: number
  force: boolean
  /** Without one, a preview is picked. */
  target?: Address
  /** How long to wait for another deploy to be done with the file. */
  lockWait?: number
}

export function claim(file: string, { holder, now, force, target, lockWait }: ClaimRequest) {
  return locked(file, lockWait, (claims) => {
    const address = target ?? pick(claims, holder, now)
    const before = claims[address]
    if (before && !force && isBusy(before, holder, now)) {
      throw new Error(describeClaim(address, before))
    }
    const mine = { ...holder, deployedAt: now, claimedUntil: now + claimTime }
    claims[address] = mine
    return {
      address,
      replaced: before && before.branch !== holder.branch ? before.branch : undefined,
      /** For a deploy that failed. Does nothing once the address was claimed again. */
      undo: () =>
        locked(file, lockWait, (latest) => {
          if (JSON.stringify(latest[address]) !== JSON.stringify(mine)) return
          if (before) latest[address] = before
          else delete latest[address]
        }),
    }
  })
}

/** The branch whose claim ended, if there was one. */
export function release(file: string, address: Address, now: number) {
  return locked(file, undefined, (claims) => {
    const held = claims[address]
    if (!held || held.claimedUntil <= now) return
    held.claimedUntil = 0
    return held.branch
  })
}

const holds = (entry: Claim, { branch, folder }: Holder) =>
  entry.branch === branch && entry.folder === folder

const isBusy = (entry: Claim, holder: Holder, now: number) =>
  entry.claimedUntil > now && !holds(entry, holder)

function describeClaim(address: Address, { branch, claimedUntil }: Claim) {
  const end = new Date(claimedUntil).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return `${address} is claimed by ${branch} until ${end}.`
}

/** The one this work holds, else an empty one, else the unclaimed one deployed longest ago. */
function pick(claims: Claims, holder: Holder, now: number): Address {
  const age = (address: Address) => claims[address]?.deployedAt ?? 0
  const held = previews
    .filter((address) => {
      const entry = claims[address]
      return entry && entry.claimedUntil > now && holds(entry, holder)
    })
    .sort((a, b) => age(b) - age(a))
  const free = previews
    .filter((address) => (claims[address]?.claimedUntil ?? 0) <= now)
    .sort((a, b) => age(a) - age(b))
  const address = held[0] ?? free[0]
  if (address) return address
  const taken = previews.map((name) => describeClaim(name, claims[name]!))
  throw new Error(`All three previews are claimed:\n${taken.join('\n')}`)
}

/** Reads, changes and writes the file while no other deploy can. */
function locked<Result>(file: string, wait = 10_000, change: (claims: Claims) => Result): Result {
  // Making a folder is atomic: only one process succeeds.
  const lock = `${file}.lock`
  const deadline = Date.now() + wait
  for (;;) {
    try {
      mkdirSync(lock)
      break
    } catch (error) {
      // Windows answers EPERM while another process is still removing the folder.
      if (!hasCode(error, 'EEXIST') && !hasCode(error, 'EPERM')) throw error
      if (Date.now() > deadline) {
        throw new Error(`Another deploy holds ${lock}. If none is running, delete that folder.`, {
          cause: error,
        })
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20)
    }
  }
  try {
    const claims = read(file)
    const result = change(claims)
    // In one step, so that a deploy that is stopped does not leave half a file.
    writeFileSync(`${file}.new`, JSON.stringify(claims, null, 2))
    renameSync(`${file}.new`, file)
    return result
  } finally {
    rmdirSync(lock)
  }
}

function read(file: string): Claims {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Claims
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return {}
    throw new Error(`Cannot read ${file}. Fix it, or delete it to drop all claims.`, {
      cause: error,
    })
  }
}

const hasCode = (error: unknown, code: string) =>
  error instanceof Error && 'code' in error && error.code === code
