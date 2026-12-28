import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const [dir, ...sheets] = process.argv.slice(2)
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1700, height: 900 } })
for (const s of sheets) {
  const [name, ids] = s.split(':')
  await p.setContent('<body style="margin:0;background:#f0f;display:flex;gap:12px;width:max-content;align-items:start">' + ids.split(',').map((i) => `<img src="data:image/png;base64,${readFileSync(`${dir}/ff-${i.padStart(2, '0')}.png`, 'base64')}">`).join(''))
  await p.locator('body').screenshot({ path: `${dir}/${name}.png` })
}
await b.close()
