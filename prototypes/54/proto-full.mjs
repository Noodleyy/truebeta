import { firefox, chromium } from '@playwright/test'
const [url, dir] = process.argv.slice(2)
await Promise.all([[firefox, 'ff', 412], [chromium, 'cr', 360]].map(async ([type, name, width]) => {
  const b = await type.launch(); const p = await b.newPage({ viewport: { width, height: 785 } })
  await p.goto(url); const app = p.frameLocator('iframe')
  await app.getByRole('button', { name: 'Skip rest' }).waitFor()
  for (let i = 0; i < 4; i++) {
    await p.waitForTimeout(500)
    console.log(name, await p.evaluate(() => { const f = document.querySelector('iframe'), d = f.contentDocument, w = (s) => Math.round(d.querySelector(s).getBoundingClientRect().width); return `${d.documentElement.dataset.variant} app ${f.clientHeight}/${innerHeight} over ${d.documentElement.scrollHeight - f.clientHeight} wide ${d.documentElement.scrollWidth - f.clientWidth} ring ${w('.proto-ring')} skip ${w('.proto-skip')}` }))
    await p.screenshot({ path: `${dir}/ff-${name === 'ff' ? 5 : 6}${i}.png` })
    await p.getByRole('button', { name: 'Next layout' }).click()
  }
  await p.getByRole('button', { name: 'Options' }).click(); await p.waitForTimeout(400)
  await p.screenshot({ path: `${dir}/ff-${name === 'ff' ? 5 : 6}4.png` }); await b.close()
}))
