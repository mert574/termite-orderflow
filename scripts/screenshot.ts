// Opens the running demo in Chrome and saves a screenshot.
//
//   pnpm dev                                  in another terminal
//   node scripts/screenshot.ts [url] [out.png]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5173/'
const out = process.argv[3] ?? 'screenshot.png'

// Uses the installed Chrome so Playwright does not download its own browsers.
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 })
  page.on('console', (msg) => console.log(`console ${msg.type()}: ${msg.text()}`))
  page.on('pageerror', (err) => console.log(`page error: ${err.message}`))
  await page.goto(url)
  await page.waitForSelector('body[data-ready]', { timeout: 60_000 })
  console.log(`status: ${await page.textContent('#status')}`)
  // Wait for the draw scheduled with requestAnimationFrame.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.screenshot({ path: out })
  console.log(`saved ${out}`)
} finally {
  await browser.close()
}
