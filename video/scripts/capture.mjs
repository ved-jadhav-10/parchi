// Captures the real app, in English and Hindi, as textures plus a layout.json of element boxes.
// Serve a build of the app first (repo root: npx vite build, then npx vite preview --port 5611 --strictPort), then `npm run capture`.
// Uses the installed Microsoft Edge. The bill is made up: no real shop, person or doctor.
import { chromium } from 'playwright-core'
import fs from 'node:fs'

// the list tool's address: the site's front page is now a landing page
const BASE = process.env.BASE ?? 'http://localhost:5611/#list'
const NAMES = ['Dolo 650', 'Sinarest', 'Thyronorm 50', 'Ashwagandha']
const DPR = 2.5
const VIEW = { width: 1280, height: 720 }

const BILL = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:36px;background:#fff;color:#111;font:19px/1.5 Arial}
h1{font-size:26px;margin:0}p{margin:4px 0}table{border-collapse:collapse;width:100%;margin:16px 0}
th,td{text-align:left;padding:9px 8px}th{border-bottom:1px solid #333}hr{border:0;border-top:1px solid #444}</style>
<h1>SAMPLE Medical Stores</h1><p>Sample bill. Not a real shop.</p><hr>
<table><tr><th>No</th><th>Item Name</th><th>Qty</th><th>Amount</th></tr>
<tr><td>1</td><td>Dolo 650 Tablet</td><td>10</td><td>31.00</td></tr>
<tr><td>2</td><td>Sinarest Tab</td><td>10</td><td>54.50</td></tr>
<tr><td>3</td><td>Thyronorm 50 Tab</td><td>30</td><td>48.00</td></tr>
<tr><td>4</td><td>Ashwagandha Churna</td><td>1</td><td>120.00</td></tr></table><hr><p>Total Amount: 253.50</p>`

fs.mkdirSync('public/textures', { recursive: true })
const browser = await chromium.launch({ channel: 'msedge' })

const billPage = await browser.newPage({ viewport: { width: 720, height: 200 }, deviceScaleFactor: 2 })
await billPage.setContent(BILL)
const bill = await billPage.screenshot({ fullPage: true, type: 'jpeg', quality: 92 })
fs.writeFileSync('public/textures/bill.jpg', bill)
await billPage.close()

const BOXES = {
  combo: '.combo', input: '[role=combobox]', list: '[role=listbox]:not([hidden])', options: '[role=listbox]:not([hidden]) [role=option]',
  slip: '.slip-paper', head: '.slip-head', together: '.xc', findings: '.xc-finding', advice: '.xc-advice', items: '[data-testid=item]',
  titles: '[data-testid=item] .item-head', comp: '[data-testid=item] .comp', fx: '[data-testid=item] .fx',
  serious: '[data-testid=item] .fx-serious', tools: '.slip-tools', save: '.save', dialog: 'dialog', scanItems: '[data-testid=scan-item]',
}

const capture = async (lang) => {
  const out = `public/textures/${lang}`
  fs.mkdirSync(out, { recursive: true })
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DPR, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  const language = () => page.getByRole('button', { name: lang === 'hi' ? 'हिन्दी' : 'English' }).click()
  const shots = {}
  const shot = async (name, fullPage = false) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(250)
    const boxes = {}
    for (const [k, sel] of Object.entries(BOXES)) {
      boxes[k] = await page.locator(sel).evaluateAll((els) =>
        els.map((e) => {
          const b = e.getBoundingClientRect()
          return { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width), h: Math.round(b.height) }
        }),
      )
    }
    const pageH = fullPage ? await page.evaluate(() => document.documentElement.scrollHeight) : page.viewportSize().height
    await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 92, fullPage })
    shots[name] = { pageH, ...boxes }
  }

  await page.goto(BASE)
  await language()
  const input = page.getByRole('combobox')
  await input.click()
  await page.waitForTimeout(1500)
  await shot('type-0-0')
  for (const [i, name] of NAMES.entries()) {
    for (let n = 1; n <= name.length; n++) {
      await input.fill(name.slice(0, n))
      await page.waitForTimeout(450)
      await shot(`type-${i}-${n}`)
    }
    await input.press('Enter')
    await page.locator('[data-testid=item]').nth(i).locator('.comp').first().waitFor()
    await page.waitForTimeout(1200)
    await page.evaluate(() => scrollTo(0, 0))
    await shot(`type-${i + 1}-0`)
  }
  await page.locator('.xc-finding').nth(1).waitFor()
  await page.evaluate(() => document.activeElement.blur())
  await page.waitForTimeout(1500)
  await shot('full', true)
  const text = await page.locator('main').innerText()

  // the made-up bill, read by the app's own scanner
  // tall, so the dialog shows more of what was found at once
  await page.setViewportSize({ width: VIEW.width, height: 1400 })
  await page.reload()
  await language()
  await page.locator('.scan-open').click()
  await page.getByTestId('scan-file').setInputFiles({ name: 'bill.jpg', mimeType: 'image/jpeg', buffer: bill })
  await page.getByTestId('scan-item').first().waitFor({ timeout: 90000 })
  await page.waitForTimeout(1200)
  const blur = () => page.evaluate(() => document.activeElement.blur())
  await blur()
  await shot('scan-0')
  const boxes = page.getByTestId('scan-item').getByRole('checkbox')
  const count = await boxes.count()
  console.log(lang, 'captured; bill names found:', count, 'page text length', text.length)
  const scrollDialog = (end) => page.locator('dialog').evaluate((d, end) => (d.scrollTop = end ? d.scrollHeight : 0), end)
  await scrollDialog(false)
  for (let i = 0; i < count; i++) {
    // the last two names sit below the fold, as in the app: scroll the dialog down for them
    if (i === 2) {
      await scrollDialog(true)
      await shot('scan-2b')
    }
    await boxes.nth(i).check()
    await blur()
    await shot(`scan-${i + 1}`)
  }
  shots.scanCount = count
  await ctx.close()
  return shots
}

const [en, hi] = await Promise.all([capture('en'), capture('hi')])
fs.writeFileSync('src/layout.json', JSON.stringify({ en, hi }))
await browser.close()
