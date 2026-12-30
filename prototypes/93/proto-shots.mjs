/* eslint-disable */
import { chromium } from '@playwright/test'
const out = process.argv[2],
  base = 'http://localhost:4193'
const browser = await chromium.launch()
const errors = []
async function run(name, size, v, situation, act) {
  const ctx = await browser.newContext({
    viewport: size,
    permissions: ['clipboard-read', 'clipboard-write'],
    reducedMotion: 'reduce',
  })
  const page = await ctx.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`))
  try {
    await page.goto(`${base}/?share=${v}&receive=${v}&paste=${v}`)
    await page.getByRole('button', { name: /[▴▾]/ }).click()
    await page.getByRole('button', { name: situation, exact: true }).click()
    await page.waitForTimeout(700)
    if (act) await act(page)
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true })
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (over > 0) errors.push(`${name}: overflows by ${over}px`)
  } catch (e) {
    errors.push(`${name}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
    await page.screenshot({ path: `${out}/${name}.png` })
  }
  await ctx.close()
}
const m = { width: 412, height: 860 },
  d = { width: 1280, height: 850 }
const click = (n) => (p) => p.getByRole('button', { name: n }).first().click()
const home = 'Home, with my own routines',
  some = 'Receive: I have some of it'
const jobs = []
for (const [k, size] of [
  ['m', m],
  ['d', d],
])
  for (const v of 'ABC')
    jobs.push(
      [`${k}-receive-${v}`, size, v, some],
      [`${k}-visitor-${v}`, size, v, 'Receive: never used TrueBeta'],
      [`${k}-added-${v}`, size, v, 'Receive: I have a “Pull day” too', click('Add to my routines')],
    )
for (const [k, size] of [
  ['m', m],
  ['d', d],
])
  jobs.push(
    [`${k}-share-A`, size, 'A', 'Edit a routine', click('Share routine')],
    [
      `${k}-share-B`,
      size,
      'B',
      home,
      (p) => p.getByRole('link', { name: 'Share Push and core' }).click(),
    ],
    [
      `${k}-share-C`,
      size,
      'C',
      home,
      async (p) => {
        await p.getByRole('button', { name: 'Share Push and core' }).click()
        await click('Other duration')(p)
      },
    ],
    [`${k}-paste-A`, size, 'A', home, click('Paste a link')],
    [
      `${k}-paste-B`,
      size,
      'B',
      home,
      async (p) => {
        await p.getByRole('link', { name: 'New routine' }).click()
        await p.waitForTimeout(400)
      },
    ],
    [`${k}-paste-C`, size, 'C', home, (p) => p.getByRole('link', { name: 'Settings' }).click()],
  )
jobs.push(
  ['m-expired', m, 'A', 'Link expired'],
  ['m-damaged', m, 'A', 'Link damaged'],
  ['m-newer', m, 'A', 'Link from a newer version'],
  ['m-big', m, 'A', 'Routine too big for a link', click('Share routine')],
  ['m-none', m, 'A', 'Routine without exercises', click('Share routine')],
  [
    'm-dirty',
    m,
    'A',
    'Edit a routine',
    async (p) => {
      await p.getByLabel('Name').fill('Push day')
      await click('Share routine')(p)
    },
  ],
  ['m-ios', m, 'A', 'Receive: first time, on iPhone', click('Add to my routines')],
  [
    'm-roundtrip',
    m,
    'A',
    'Edit a routine',
    async (p) => {
      await click('Share routine')(p)
      await click('Copy link')(p)
      await p.waitForTimeout(300)
      const l = await p.evaluate(() => navigator.clipboard.readText())
      console.log('link length', l.length)
      await p.goto(base + '/?paste=A')
      await click('Paste a link')(p)
      await p.getByLabel('Link to a shared routine').fill('Look: ' + l)
      await p.waitForURL(/shared/)
    },
  ],
)
let i = 0
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (i < jobs.length) await run(...jobs[i++])
  }),
)
await browser.close()
console.log(errors.join('\n') || 'no errors', jobs.length)
