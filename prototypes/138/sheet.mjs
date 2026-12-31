/* eslint-disable */
// Puts screenshots side by side. Usage: node sheet.mjs <dir> <height> <out>=<a>,<b>,... [more sheets]
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const [dir, height, ...sheets] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--mute-audio'] })
await Promise.all(
  sheets.map(async (sheet) => {
    const [out, names] = sheet.split('=')
    const page = await browser.newPage({ viewport: { width: 3000, height: 200 } })
    await page.setContent(
      `<div id=a style="display:inline-flex;gap:10px;background:red;align-items:start">${names
        .split(',')
        .map(
          (n) =>
            `<img height=${height} src="data:image/png;base64,${readFileSync(`${dir}/${n}.png`, 'base64')}">`,
        )
        .join('')}</div>`,
    )
    await page.locator('#a').screenshot({ path: `${dir}/${out}.png` })
  }),
)
await browser.close()
