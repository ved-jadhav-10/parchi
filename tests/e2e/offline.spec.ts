import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

test.use({ serviceWorkers: 'allow' })

const input = (page: Page) => page.getByRole('combobox')
const items = (page: Page) => page.getByTestId('item')
const dialog = (page: Page) => page.getByRole('dialog')
const photo = { name: 'bill.jpg', mimeType: 'image/jpeg', buffer: readFileSync('tests/fixtures/scan/bill.jpg') }

async function add(page: Page, text: string) {
  await input(page).fill(text)
  await input(page).press('Enter')
}

/** The first visit, up to the worker having everything and looking after the page. */
async function installed(page: Page) {
  await page.goto('/#list')
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30_000 })
}

const keptUrls = (page: Page) =>
  page.evaluate(async () => {
    const all = await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map((r) => r.url)))
    return all.flat()
  })

async function scan(page: Page) {
  await page.getByRole('button', { name: 'Scan a PDF or photo' }).click()
  await page.getByTestId('scan-file').setInputFiles(photo)
}
const results = (page: Page) => expect(dialog(page).getByRole('heading', { name: 'Tick what you take' })).toBeVisible({ timeout: 40_000 })

test('works with no connection after one visit', async ({ page, context }) => {
  test.setTimeout(90_000)
  await installed(page)
  const kept = await keptUrls(page)
  // nothing of the scan reader, nor what no browser asks for
  expect(kept.filter((u) => /\/vendor\/|assets\/pdf|\.woff$|third-party|latin-ext|vietnamese/.test(u))).toEqual([])

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('checkbox', { name: 'Keep this list on this device' }).check()
  await add(page, 'Ecosprin 75')
  await add(page, 'Warf 5')
  await add(page, 'Ashwagandha')
  await expect(items(page)).toHaveCount(3)
  await expect(items(page).first()).toContainText('Aspirin 75 mg')
  await expect(items(page).first().getByRole('region', { name: 'Side effects' })).toContainText('Get medical help')
  await expect(page.getByRole('region', { name: 'Taken together' })).toContainText('Important')
  await expect(page.getByRole('region', { name: 'Taken together' })).not.toContainText('could not be')

  await page.reload()
  await expect(items(page)).toHaveCount(3)

  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.print-sheet')).toContainText('Ecosprin 75')
  await page.emulateMedia({ media: 'screen' })

  await page.getByRole('link', { name: 'Where this information comes from' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where this information comes from')
  await page.getByRole('link', { name: 'Back to your list' }).click()

  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('आप कौन सी दवा लेते हैं?')
  await page.waitForFunction(async () => {
    await document.fonts.ready
    return [...document.fonts].some((f) => f.family.includes('Noto Sans Devanagari') && f.status === 'loaded')
  })
})

test('scanning needs the connection once, and then works without it', async ({ page, context }) => {
  test.setTimeout(150_000)
  await installed(page)
  await context.setOffline(true)
  await scan(page)
  // said, not left spinning
  await expect(dialog(page).getByRole('alert')).toHaveText('Scanning needs the internet the first time. After that it works without it.', { timeout: 40_000 })
  await dialog(page).getByRole('button', { name: 'Close' }).click()

  await context.setOffline(false)
  await scan(page)
  await results(page)
  await dialog(page).getByRole('button', { name: 'Close' }).click()
  // the PDF reader follows, for someone who has now scanned
  await expect.poll(async () => (await keptUrls(page)).filter((u) => u.includes('assets/pdf')).length, { timeout: 30_000 }).toBe(2)

  await context.setOffline(true)
  await page.reload()
  await scan(page)
  await results(page)
})

test('with data saver on, keeps only what the visit used', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  // the worker has its own navigator
  await context.route('**/sw.js', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: (await response.text()).replace('!!self.navigator.connection?.saveData', 'true') })
  })
  await installed(page)
  const kept = await keptUrls(page)
  expect(kept.some((u) => u.includes('brands.json'))).toBe(true)
  expect(kept.filter((u) => /ddi\.json|devanagari|SourcesPage/.test(u))).toEqual([])
})

test('the home page works with no connection after one visit', async ({ page, context }) => {
  test.setTimeout(90_000)
  await page.goto('/')
  // the worker is started once the list has been got ready behind the page
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30_000 })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Know what is in the medicines you take.')
  await page.getByRole('link', { name: 'Check what you take' }).first().click()
  await add(page, 'Dolo 650')
  await expect(items(page)).toContainText('Paracetamol 650 mg')
  await page.getByRole('link', { name: 'Where this information comes from' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where this information comes from')
})
