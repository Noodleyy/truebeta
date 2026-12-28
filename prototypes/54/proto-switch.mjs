import { firefox, chromium } from '@playwright/test'
await Promise.all([[firefox, 'ff'], [chromium, 'cr']].map(async ([type, name]) => {
  const b = await type.launch(); const p = await b.newPage({ viewport: { width: 412, height: 800 } })
  await p.goto(process.argv[2]); const app = p.frameLocator('iframe')
  await app.getByRole('button', { name: 'Skip rest' }).waitFor(); await p.waitForTimeout(500)
  const state = () => p.evaluate(() => { const d = document.querySelector('iframe').contentDocument; const r = (s) => { const x = d.querySelector(s).getBoundingClientRect(); return [x.x, x.y, x.width].map(Math.round).join() }; return `${d.documentElement.dataset.variant} ring ${r('.proto-ring')} skip ${r('.proto-skip')} | ${document.querySelector('#root > div p').textContent}` })
  const out = [await state()]
  for (const step of ['tap', 'tap', 'key', 'key']) {
    if (step === 'tap') await p.getByRole('button', { name: 'Next layout' }).click(); else await p.keyboard.press('ArrowRight')
    await p.waitForTimeout(400); out.push(`${step}: ${await state()}`)
  }
  console.log([name, ...out].join('\n  ')); await b.close()
}))
