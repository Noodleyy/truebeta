import { firefox, chromium } from '@playwright/test'
const out = process.argv[2]
const base = 'http://127.0.0.1:4654'
const cases = []
for (const variant of 'ABC') for (const c of [{}, { text: '130%' }, { name: 'long' }, { height: 700 }, { height: 560 }, {height: 360}]) cases.push({ variant, height: 640, rest: 'running', ...c })
for (const measure of ['reps', 'seconds']) for (const height of [640, 700, 780]) for (const width of [412, 360]) cases.push({ variant: 'A', rest: 'none', measure, height, width })
cases.push({ variant: 'A', height: 640, rest: 'none', text: '130%' }, { variant: 'A', height: 640, rest: 'none', measure: 'seconds', idle: 'as now' })
async function run(type, name) {
  const browser = await type.launch()
  const lines = []
  const queue = cases.map((c, i) => [i, c])
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let next; (next = queue.shift()); ) {
      const [i, { wait = 0, undo, width = 412, ...c }] = next
      const context = await browser.newContext({ viewport: { width, height: 950 }, reducedMotion: 'reduce' })
      const page = await context.newPage()
      page.on('console', (m) => /content.security/i.test(m.text()) && console.log('CSP', m.text()))
      await page.goto(`${base}/?${new URLSearchParams({ ...c, screen: c.height })}`)
      const app = page.frameLocator('iframe')
      await app.getByRole('button', { name: 'Log set' }).waitFor()
      if (undo) { await app.getByRole('button', { name: /^Set 1,/ }).click(); await app.getByRole('button', { name: /^Take back/ }).click(); await app.getByRole('button', { name: 'Undo' }).waitFor() }
      await page.waitForTimeout(400 + wait * 1000)
      const m = await page.frames()[1].evaluate(() => {
        const box = (s) => document.querySelector(s)?.getBoundingClientRect()
        const b = document.querySelector('[aria-label="Log set"]'), r = b.getBoundingClientRect()
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        const h = document.documentElement
        const rest = box('.proto-rest'), kids = [...document.querySelectorAll('.proto-rest > *')].map((e) => e.getBoundingClientRect()).filter((x) => x.width)
        return { over: h.scrollHeight - innerHeight, wide: h.scrollWidth - innerWidth, check: Math.round(r.bottom), tab: Math.round(box('[data-tab-bar]').top), tappable: b.contains(hit), slot: Math.round(box('.proto-slot')?.height ?? 0), ring: Math.round(box('.proto-ring')?.width ?? 0), time: [...document.querySelectorAll('.proto-time-in,.proto-time-out')].filter((e) => e.offsetWidth).map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize))).join(), spill: rest ? Math.round(Math.max(...kids.map((k) => k.right)) - rest.right) : 0 }
      })
      lines[i] = `${name} ${JSON.stringify({ ...c, width, undo })} ${JSON.stringify(m)}`
      await page.locator('iframe').screenshot({ path: `${out}/${name}-${String(i).padStart(2, '0')}.png` })
      await context.close()
    }
  }))
  await browser.close()
  console.log(lines.join('\n').replace(/"/g, ''))
}
await Promise.all([run(firefox, 'ff'), run(chromium, 'cr')])
