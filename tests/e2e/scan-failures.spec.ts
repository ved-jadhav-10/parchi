// When the text reader's own files do not arrive: said plainly, stopped, and possible to try again.
import { expect, test, type Page } from '@playwright/test'

const NEEDS = 'Scanning needs the internet the first time. After that it works without it.'
const dialog = (page: Page) => page.getByRole('dialog')
const results = (page: Page) => expect(dialog(page).getByRole('heading', { name: 'Tick what you take' })).toBeVisible({ timeout: 25_000 })
const readers = (page: Page) => page.workers().filter((w) => w.url().includes('vendor/tesseract')).length

async function scan(page: Page) {
  await page.getByRole('button', { name: 'Scan a PDF or photo' }).click()
  await page.getByTestId('scan-file').setInputFiles('tests/fixtures/scan/bill.jpg')
}

for (const file of ['worker.min.js', 'tesseract-core-*', 'eng.traineddata.gz']) {
  test(`says so when ${file} cannot be fetched, stops the reader, and tries again`, async ({ page, context }) => {
    test.setTimeout(60_000)
    await context.route(`**/vendor/tesseract/${file}`, (route) => route.abort())
    await page.goto('/#list')
    await scan(page)
    await expect(dialog(page).getByRole('alert')).toHaveText(NEEDS, { timeout: 25_000 })
    await expect.poll(() => readers(page)).toBe(0)

    await context.unroute(`**/vendor/tesseract/${file}`)
    await dialog(page).getByRole('button', { name: 'Try again' }).click()
    await results(page)
  })
}

test('gives up on a reader that goes quiet, and stops it', async ({ page, context }) => {
  await context.route('**/vendor/tesseract/eng.traineddata.gz', () => {})
  await page.clock.install()
  await page.goto('/#list')
  await scan(page)
  await expect(dialog(page).getByRole('status')).toHaveText('Getting the text reader ready…')
  await expect.poll(() => readers(page)).toBe(1)
  await page.clock.fastForward(181_000)
  await expect(dialog(page).getByRole('alert')).toContainText('Reading stopped because nothing happened for a long time.')
  await expect.poll(() => readers(page)).toBe(0)
})
