// `npm run deploy:dev`: puts the checkout on a preview, or one HTML prototype on proto
// (docs/development.md).
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { claim, release } from './claims.ts'
import { deployPlan, type Address } from './deployPlan.ts'
import { prototypeConfig, withPrototypeIcons } from './staticWebApp.ts'

const root = resolve(import.meta.dirname, '..')
/** In the user folder, so that every worktree on the PC sees it. */
const claimsFile = join(homedir(), '.truebeta-deploys.json')

function run(script: string, args: string[], cwd: string, env = process.env) {
  const bin = join(root, 'node_modules', script)
  const { status } = spawnSync(process.execPath, [bin, ...args], { cwd, env, stdio: 'inherit' })
  if (status !== 0) throw new Error(`${script} failed.`)
}

function currentBranch() {
  const git = spawnSync('git', ['branch', '--show-current'], { cwd: root, encoding: 'utf8' })
  if (git.status !== 0) throw new Error('Cannot read the branch with git.')
  return git.stdout.trim() || 'a detached HEAD'
}

/** `html` is the text of a prototype; without it, the app is built. */
function upload(address: Address, html: string | undefined, temp: string) {
  const tokenName = `AZURE_SWA_TOKEN_${address.toUpperCase()}`
  const token = process.env[tokenName]
  // Without one, the CLI would sign in to Azure instead.
  if (!token) throw new Error(`Set ${tokenName} first (docs/development.md).`)

  const files = join(temp, 'upload')
  if (html === undefined) {
    run('vite/bin/vite.js', ['build', '--mode', `azure-${address}`, '--outDir', files], root)
  } else {
    mkdirSync(files)
    cpSync(join(root, 'hosting/icons/proto'), files, { recursive: true })
    writeFileSync(join(files, 'index.html'), withPrototypeIcons(html))
    writeFileSync(join(files, 'staticwebapp.config.json'), JSON.stringify(prototypeConfig()))
  }

  // From a folder of its own: the CLI reads `.env` and `swa-cli.config.json` where it starts,
  // and refuses to start inside what it uploads.
  const cwd = join(temp, 'cli')
  mkdirSync(cwd)
  run(
    '@azure/static-web-apps-cli/dist/cli/bin.js',
    // Each address is an app of its own, so its production environment is the whole of it.
    ['deploy', files, '--env', 'production', '--swa-config-location', files],
    cwd,
    { ...process.env, SWA_CLI_DEPLOYMENT_TOKEN: token },
  )
}

try {
  const plan = deployPlan(process.argv.slice(2))
  if (plan.command === 'release') {
    const branch = release(claimsFile, plan.target, Date.now())
    console.log(
      branch ? `Released ${plan.target}, claimed by ${branch}.` : `${plan.target} was not claimed.`,
    )
  } else {
    // Before the claim: a wrong path must not cost one.
    const html = plan.html === undefined ? undefined : readFileSync(resolve(plan.html), 'utf8')
    const holder = { branch: currentBranch(), folder: root }
    const { address, replaced, undo } = claim(claimsFile, { ...plan, holder, now: Date.now() })
    console.log(`Deploying to ${address}.`)
    const temp = mkdtempSync(join(tmpdir(), 'truebeta-deploy-'))
    try {
      upload(address, html, temp)
    } catch (error) {
      try {
        undo()
      } catch (undoError) {
        // The error of the upload is the one to report last.
        console.error(undoError instanceof Error ? undoError.message : undoError)
      }
      throw error
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
    console.log(`\nDeployed to https://${address}.truebeta.noodleyy.dev`)
    if (replaced) console.log(`It replaced ${replaced}.`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
