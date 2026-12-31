/* eslint-disable */
// Puts screenshots side by side. Usage: node sheet.mjs <dir> <out.png> <height> name name …
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const [dir, out, height, ...names] = process.argv.slice(2)
const b = await chromium.launch({ args: ['--mute-audio'] })
const p = await b.newPage({ viewport: { width: 1900, height: 800 } })
await p.setContent(
  `<body style="margin:8px;display:flex;flex-wrap:wrap;gap:12px;align-items:start;background:#888;font:16px sans-serif">${names
    .map(
      (n) =>
        `<figure style="margin:0"><figcaption>${n}</figcaption><img style="max-height:${height}px;max-width:900px" src="data:image/png;base64,${readFileSync(`${dir}/${n}.png`).toString('base64')}"></figure>`,
    )
    .join('')}`,
)
await p.waitForTimeout(300)
await p.screenshot({ path: out, fullPage: true })
await b.close()
