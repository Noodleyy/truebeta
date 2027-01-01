/* global process */
// PROTOTYPE for ticket 202, throwaway. Puts pictures side by side: node 202-sheet.mjs <folder> <out> <height> <names...>
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const [folder, out, height, ...names] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--mute-audio'] })
const page = await browser.newPage({ viewport: { width: 1800, height: 900 } })
const data = (name) => `data:image/png;base64,${readFileSync(`${folder}/${name}.png`, 'base64')}`
await page.setContent(
  `<body style="margin:0;background:#888;display:inline-flex;gap:12px;align-items:start">${names.map((n) => `<img src="${data(n)}" style="height:auto;max-height:${height}px">`).join('')}`,
)
await page.locator('body').screenshot({ path: `${folder}/${out}.png` })
await browser.close()
