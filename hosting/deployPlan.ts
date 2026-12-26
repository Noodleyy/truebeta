// What `npm run deploy:dev` may do. One Azure token opens every environment, the dev site
// included, so this is what keeps a deploy from a PC on a preview (docs/deployment.md).
export type DeployPlan = { environment: string; html?: string }

const tryOut = 'tryout'
const usage = 'Usage: npm run deploy:dev [-- <name> [--html <file>]]'

export function deployPlan(args: string[]): DeployPlan {
  const [name = tryOut, flag, html, ...rest] = args[0]?.startsWith('--')
    ? [undefined, ...args]
    : args
  if (rest.length > 0 || (flag !== undefined && (flag !== '--html' || !html)))
    throw new Error(usage)
  // Azure calls the dev site `default` and its CLI `production` or `prod`.
  if (['default', 'production', 'prod'].includes(name)) {
    throw new Error(`"${name}" is the dev site. Only a push to main deploys there.`)
  }
  if (!/^[a-z0-9]{1,16}$/.test(name)) {
    throw new Error(`"${name}": a preview name is 1 to 16 lowercase letters and digits.`)
  }
  if (!html) return { environment: name }
  if (name === tryOut) {
    throw new Error(`A prototype needs a name of its own, such as p28: "${tryOut}" is the app's.`)
  }
  return { environment: name, html }
}
