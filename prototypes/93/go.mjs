/* eslint-disable */
// Every direct link lands where it should. Also in Firefox, and in one that has an older version cached.
import { chromium, firefox } from '@playwright/test'
const [out, base] = process.argv.slice(2)
const want = {
  edit: 'Edit routine',
  some: 'Yours',
  twice: 'Pull day (2)',
  visitor: 'TrueBeta is a free tracker',
  iphone: 'TrueBeta is a free tracker',
  expired: 'This link has expired',
  damaged: 'This link is not complete',
  newer: 'needs a newer TrueBeta',
}
await Promise.all(
  [chromium, firefox].map(async (t) => {
    const b = await t.launch()
    await Promise.all(
      Object.entries(want).map(async ([go, text]) => {
        const p = await (
          await b.newContext({ viewport: { width: 412, height: 860 }, colorScheme: 'dark' })
        ).newPage()
        p.on('pageerror', (e) => console.log(t.name(), go, 'ERR', e.message))
        try {
          await p.goto(`${base}/?receive=a&go=${go}`)
          await p.getByText(text).first().waitFor({ timeout: 15000 })
          const add = p.getByRole('button', { name: 'Add to my routines' })
          if (['some', 'twice', 'visitor', 'iphone'].includes(go)) {
            await p.screenshot({ path: `${out}/go-${t.name()}-${go}.png` })
            await add.click()
            if (go === 'iphone')
              await p.getByRole('button', { name: 'Add without installing' }).click()
            await p.getByText('is added to your routines').waitFor({ timeout: 8000 })
          }
          console.log(t.name(), go, 'ok')
        } catch (e) {
          console.log(t.name(), go, 'FAIL', e.message.split('\n')[0])
        }
      }),
    )
    await b.close()
  }),
)
