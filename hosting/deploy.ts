// `npm run deploy:dev`: puts the checkout, or one HTML prototype, on a preview environment
// (docs/development.md).
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { deployPlan } from './deployPlan.ts'
import { prototypeConfig } from './staticWebApp.ts'

const tokenName = 'AZURE_STATIC_WEB_APPS_API_TOKEN'
const root = resolve(import.meta.dirname, '..')

function run(script: string, args: string[], cwd: string, env = process.env) {
  const bin = join(root, 'node_modules', script)
  const { status } = spawnSync(process.execPath, [bin, ...args], { cwd, env, stdio: 'inherit' })
  if (status !== 0) throw new Error(`${script} failed.`)
}

const temp = mkdtempSync(join(tmpdir(), 'truebeta-deploy-'))
try {
  const { environment, html } = deployPlan(process.argv.slice(2))
  const token = process.env[tokenName]
  // Without one, the CLI would sign in to Azure instead.
  if (!token) throw new Error(`Set ${tokenName} first (docs/development.md).`)

  const upload = join(temp, 'upload')
  if (html) {
    mkdirSync(upload)
    copyFileSync(resolve(html), join(upload, 'index.html'))
    writeFileSync(join(upload, 'staticwebapp.config.json'), JSON.stringify(prototypeConfig()))
  } else {
    const build = ['build', '--mode', 'azure-tryout', '--outDir', upload]
    run('vite/bin/vite.js', build, root)
  }

  // From a folder of its own: the CLI reads `.env` and `swa-cli.config.json` where it starts,
  // and refuses to start inside what it uploads.
  const cwd = join(temp, 'cli')
  mkdirSync(cwd)
  run(
    '@azure/static-web-apps-cli/dist/cli/bin.js',
    ['deploy', upload, '--env', environment, '--swa-config-location', upload],
    cwd,
    { ...process.env, SWA_CLI_DEPLOYMENT_TOKEN: token },
  )
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  rmSync(temp, { recursive: true, force: true })
}
