/* eslint-disable */
// Every situation in every variant, on a phone and on desktop. Usage: node shots.mjs <out> <base> [filter]
import { chromium } from '@playwright/test'
const [out, base, filter = ''] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--mute-audio'] })
const m = { width: 412, height: 860 }
const d = { width: 1280, height: 850 }
const errors = []
const jobs = []
const shot = (name, go, v, act, sizes = { m, d }) => {
  for (const [k, size] of Object.entries(sizes)) {
    const full = `${k}-${name}`
    if (full.includes(filter)) jobs.push([full, size, go, v, act])
  }
}
const btn = (n) => (p) => p.getByRole('button', { name: n }).first().click()
const lnk = (n) => (p) => p.getByRole('link', { name: n }).first().click()
const seq =
  (...acts) =>
  async (p) => {
    for (const a of acts) {
      await a(p)
      await p.waitForTimeout(350)
    }
  }
for (const v of 'ABC') {
  shot(`find-new-${v}`, 'new', `find=${v}`)
  shot(`find-own-${v}`, 'own', `find=${v}`)
  shot(`home-week2-${v}`, 'week2', `home=${v}`)
  shot(`home-none-${v}`, 'none', `home=${v}`, undefined, { m })
  shot(`home-two-${v}`, 'two', `home=${v}`)
  shot(`home-deload-${v}`, 'deload', `home=${v}`, undefined, { m })
  shot(`home-rest-${v}`, 'rest', `home=${v}`, undefined, { m })
  shot(`adjust-${v}`, 'week2', `adjust=${v}`, lnk(/^Front lever hypertrophy/))
}
shot('find-B-page', 'own', 'find=B', lnk('New routine'))
shot('find-C-page', 'own', 'find=C', lnk('Training plans'))
const open = lnk(/^Front lever hypertrophy/)
shot('choose-A', 'own', 'choose=A', open)
shot('choose-A-sheet', 'own', 'choose=A', seq(open, btn(/^Unsupported/)))
shot('choose-B', 'own', 'choose=B', open)
shot('choose-B-step', 'own', 'choose=B', seq(open, btn('Choose your exercises')))
shot(
  'choose-B-pull',
  'own',
  'choose=B',
  seq(
    open,
    btn('Choose your exercises'),
    btn(/^Next$/),
    btn(/^Next$/),
    btn(/^Next$/),
    btn(/^Next$/),
    btn(/^Next$/),
  ),
)
shot('choose-C', 'own', 'choose=C', open)
shot('choose-C-open', 'own', 'choose=C', seq(open, btn(/^Front lever hold/)))
shot('added', 'own', 'choose=A', seq(open, btn('Add plan')))
shot('have', 'week2', 'find=B', seq(lnk('New routine'), lnk(/^Front lever hypertrophy/)), { m })
shot('adjust-A-sheet', 'week2', 'adjust=A', seq(open, btn(/^Pull-up/)))
shot('adjust-A-week', 'week2', 'adjust=A', seq(open, btn(/^Week 4/)), { m })
shot('adjust-B-week', 'week2', 'adjust=B', seq(open, btn(/^Week 4/)))
shot('editor', 'week2', 'adjust=C', seq(open, lnk(/^Hypertrophy 1/)))
shot('editor-sheet', 'week2', 'adjust=C', seq(open, lnk(/^Hypertrophy 1/), btn(/^Pull-up/)))
shot(
  'editor-swap',
  'week2',
  'adjust=C',
  seq(open, lnk(/^Hypertrophy 1/), btn(/^Pull-up/), btn(/^Swap/)),
  { m },
)
shot('share', 'week2', 'adjust=C', seq(open, lnk(/^Hypertrophy 1/), btn('Share routine')))
shot('after', 'after', '')
shot('after-start', 'after', '', btn(/^Go on with/), { m })
shot('finish', 'finish', '')
shot('second', 'second', '')
shot('second-add', 'second', '', btn(/^Add Front lever skill/), { m })
shot('progress', 'progress', '')
shot('away', 'away', '')
shot('deload-log', 'deload', 'home=A', btn('Start Hypertrophy 1'))
shot(
  'archived',
  'week2',
  '',
  seq(open, btn('Archive plan'), (p) => p.getByText('Archived', { exact: true }).click()),
  { m },
)
shot('history', 'week2', '', lnk('History'))
shot('summary-long', 'after', '', undefined, { m: { width: 390, height: 664 } })
let i = 0
await Promise.all(
  Array.from({ length: 10 }, async () => {
    while (i < jobs.length) {
      const [name, size, go, v, act] = jobs[i++]
      const ctx = await browser.newContext({
        viewport: size,
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      })
      const page = await ctx.newPage()
      page.setDefaultTimeout(6000)
      page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
      page.on('console', (x) => x.type() === 'error' && errors.push(`${name}: ${x.text()}`))
      try {
        await page.goto(`${base}/?${v}&go=${go}`)
        await page.waitForTimeout(900)
        if (act) await act(page)
        await page.waitForTimeout(350)
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (over > 0) errors.push(`${name}: overflows by ${over}px`)
        await page.screenshot({ path: `${out}/${name}.png`, fullPage: true })
      } catch (e) {
        errors.push(`${name}: ${e.message.split('\n').slice(0, 2).join(' ')}`)
        await page.screenshot({ path: `${out}/${name}.png` })
      }
      await ctx.close()
    }
  }),
)
await browser.close()
console.log(errors.join('\n') || 'no errors', jobs.length)
