// What `npm run deploy:dev` may do. It reads only the tokens of these four addresses, none of which
// opens the dev site (docs/deployment.md).
export const previews = ['preview1', 'preview2', 'preview3'] as const
const addresses = [...previews, 'proto'] as const
export type Address = (typeof addresses)[number]

export type DeployPlan =
  /** Without a target, a preview is picked. */
  | { command: 'deploy'; target?: Address; html?: string; force: boolean }
  | { command: 'release'; target: Address }

const usage = `Usage: npm run deploy:dev [-- [preview1|preview2|preview3] [--force]]
       npm run deploy:dev -- --html <file> [--force]
       npm run deploy:dev -- release <name>`

function address(name: string): Address {
  // Azure calls a production environment `default`, and its CLI `production` or `prod`.
  if (['dev', 'default', 'production', 'prod'].includes(name.toLowerCase())) {
    throw new Error(`"${name}" is the dev site. Only a push to main deploys there.`)
  }
  const found = addresses.find((known) => known === name)
  if (!found) throw new Error(`"${name}": there is preview1, preview2, preview3 or proto.`)
  return found
}

export function deployPlan(args: string[]): DeployPlan {
  const names: string[] = []
  let html: string | undefined
  let force = false
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? ''
    if (arg === '--force') force = true
    else if (arg === '--html') {
      html = args[++i]
      if (!html || html.startsWith('--')) throw new Error(usage)
    } else if (arg.startsWith('--')) throw new Error(usage)
    else names.push(arg)
  }

  if (names[0] === 'release') {
    const [, name, ...rest] = names
    if (name === undefined || rest.length > 0 || html || force) throw new Error(usage)
    return { command: 'release', target: address(name) }
  }

  const [name, ...rest] = names
  if (rest.length > 0) throw new Error(usage)
  const target = name === undefined ? undefined : address(name)
  if (html) {
    if (target && target !== 'proto') throw new Error('A prototype goes to proto only.')
    return { command: 'deploy', target: 'proto', html, force }
  }
  if (target === 'proto') throw new Error('proto takes a prototype: give it --html <file>.')
  if (force && !target) throw new Error('Name the address whose claim --force overrides.')
  return { command: 'deploy', ...(target && { target }), force }
}
