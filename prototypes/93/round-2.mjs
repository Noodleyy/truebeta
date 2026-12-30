/* eslint-disable */
// Opens D and E with each animation, pictures them halfway, open and after closing.
import { chromium } from '@playwright/test'
const [out, base] = process.argv.slice(2)
const b = await chromium.launch(),
  errors = []
const jobs = []
for (const [k, size] of [
  ['m', { width: 412, height: 860 }],
  ['d', { width: 1280, height: 850 }],
])
  for (const v of ['D', 'E']) for (const n of ['1', '2', '3']) jobs.push([k, size, v, n])
async function run([k, size, v, n]) {
  const name = `r2-${k}-${v}${n}`,
    c = await b.newContext({ viewport: size }),
    p = await c.newPage()
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`))
  try {
    await p.goto(`${base}/?share=${v}&motion=${n}`)
    await p.getByRole('button', { name: /[▴▾]/ }).click()
    await p.getByRole('button', { name: 'Edit a routine', exact: true }).click()
    const share = p.getByRole('button', { name: 'Share routine' }),
      panel = p.getByRole('region', { name: 'Share routine' })
    const field = p.getByRole('textbox', { name: 'Name', exact: true })
    await share.waitFor()
    await p.waitForTimeout(700)
    const y0 = (await field.boundingBox()).y
    await share.click()
    // Freeze every animation at the same moment, for a steady picture.
    await p.evaluate(() =>
      document.getAnimations().forEach((a) => {
        a.pause()
        a.currentTime = 110
      }),
    )
    await p.screenshot({ path: `${out}/${name}-mid.png` })
    await p.evaluate(() => document.getAnimations().forEach((a) => a.play()))
    await p.waitForTimeout(900)
    await p.screenshot({ path: `${out}/${name}-open.png` })
    const y1 = (await field.boundingBox()).y
    if (v === 'D' ? y1 <= y0 + 100 : y1 !== y0) errors.push(`${name}: field moved ${y1 - y0}`)
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth))
      errors.push(`${name}: overflow`)
    await p.keyboard.press('Escape')
    await panel.waitFor({ state: 'detached' })
    if ((await field.boundingBox()).y !== y0) errors.push(`${name}: not back in place`)
    if (!(await share.evaluate((e) => e === document.activeElement)))
      errors.push(`${name}: focus lost`)
    // Interrupted: closed while opening.
    await share.click()
    await share.click()
    await panel.waitFor({ state: 'detached' })
    await field.fill('Push day')
    await share.click()
    await p.getByRole('button', { name: 'Save and go on' }).click()
    await p.getByRole('button', { name: 'Copy link' }).waitFor()
  } catch (e) {
    errors.push(`${name}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
  }
  await c.close()
}
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    while (jobs.length) await run(jobs.shift())
  }),
)
const { readFileSync } = await import('node:fs')
const sheet = async (file, names, w) => {
  const p = await b.newPage({ viewport: { width: names.length * (w + 8), height: 400 } })
  await p.setContent(
    `<body style="margin:0;background:#888;display:flex;gap:8px">${names.map((x) => `<img style="width:${w}px" src="data:image/png;base64,${readFileSync(`${out}/r2-${x}.png`).toString('base64')}">`).join('')}`,
  )
  await p.screenshot({ path: `${out}/${file}.png`, fullPage: true })
}
if (!errors.some((e) => /Timeout/.test(e)))
  await Promise.all([
    sheet('r2-mid', ['m-D1-mid', 'm-D2-mid', 'm-D3-mid', 'm-E1-mid', 'm-E2-mid', 'm-E3-mid'], 300),
    sheet('r2-open', ['m-D1-open', 'm-E1-open', 'd-D1-open', 'd-E1-open'], 480),
  ])
await b.close()
console.log(errors.join('\n') || 'no errors')
