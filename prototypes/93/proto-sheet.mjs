/* eslint-disable */
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const dir = process.argv[2]
const sheets = {
  s1: [340, 'm-receive-A', 'm-receive-B', 'm-receive-C', 'm-visitor-A', 'm-visitor-C'],
  s2: [340, 'm-share-A', 'm-share-B', 'm-share-C', 'm-paste-A', 'm-paste-B'],
  s3: [300, 'm-added-A', 'm-expired', 'm-big', 'm-dirty', 'm-ios', 'm-roundtrip'],
  s4: [640, 'd-receive-A', 'd-receive-C', 'd-share-C'],
  s5: [640, 'd-share-A', 'd-share-B', 'd-added-B'],
}
const b = await chromium.launch()
await Promise.all(
  Object.entries(sheets).map(async ([n, [w, ...names]]) => {
    const p = await b.newPage({ viewport: { width: names.length * (w + 10), height: 500 } })
    await p.setContent(
      `<body style="margin:0;background:#888;display:flex;gap:10px;align-items:start">${names.map((x) => `<img style="width:${w}px" src="data:image/png;base64,${readFileSync(`${dir}/${x}.png`).toString('base64')}">`).join('')}`,
    )
    await p.screenshot({ path: `${dir}/${n}.png`, fullPage: true })
  }),
)
await b.close()
