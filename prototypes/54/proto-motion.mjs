import { firefox, chromium } from '@playwright/test'
const run = async (type, name) => {
  const b = await type.launch(); const p = await b.newPage({ viewport: { width: 412, height: 950 } })
  const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  for (const how of ['skip', 'takeback', 'log']) {
    await p.goto((process.argv[2] ?? 'http://127.0.0.1:4654') + '/?variant=A&height=640'); const app = p.frameLocator('iframe')
    await app.getByRole('button', { name: 'Skip rest' }).waitFor()
    if (how === 'takeback') await app.getByRole('button', { name: /^Set 2,/ }).click()
    await p.waitForTimeout(700)
    const f = p.frames()[1]
    await f.evaluate(() => { window.seen = new Set(); const t = () => { for (const a of document.getAnimations()) if (a.effect.pseudoElement?.includes('log-ring') || a.effect.pseudoElement?.includes('group(log-value')) window.seen.add(a.effect.pseudoElement + ' ' + a.animationName + ' ' + a.effect.getTiming().duration); requestAnimationFrame(t) }; t() })
    await app.getByRole('button', { name: how === 'skip' ? 'Skip rest' : how === 'log' ? 'Log set' : /^Take back/ }).click()
    await p.waitForTimeout(900)
    console.log(name, how, await f.evaluate(() => [[...window.seen], 'ring left: ' + !!document.querySelector('.proto-ring'), 'focus: ' + document.activeElement.ariaLabel]))
  }
  console.log(name, 'errors', errors); await b.close()
}
await Promise.all([run(firefox, 'ff'), run(chromium, 'cr')])
