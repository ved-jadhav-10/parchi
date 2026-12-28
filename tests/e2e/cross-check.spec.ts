import { expect, test, type Page } from '@playwright/test'

const items = (page: Page) => page.getByTestId('item')
const together = (page: Page) => page.getByRole('region', { name: 'Taken together' })
const important = (page: Page) => together(page).locator('.xc-finding.is-important')

/** Adds each and waits for its card, so the list keeps the order typed. */
async function add(page: Page, ...names: string[]) {
  const input = page.getByRole('combobox')
  for (const name of names) {
    const before = await items(page).count()
    await input.fill(name)
    await input.press('Enter')
    await expect(items(page)).toHaveCount(before + 1)
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/#list')
})

test('shows major findings open, above the cards, with moderate ones collapsed', async ({ page }) => {
  await add(page, 'Ecosprin 75')
  await expect(items(page).first().locator('.comp')).toBeVisible()
  await expect(together(page)).toHaveCount(0)
  await add(page, 'Brufen 400', 'Telma H')
  await expect(important(page)).toHaveCount(2)
  await expect(important(page).first()).toContainText('Ecosprin 75 + Brufen 400')
  await expect(important(page).first()).toContainText('aspirin and ibuprofen', { ignoreCase: true })
  await expect(important(page).nth(1)).toContainText('can harm the kidneys')
  await expect(important(page).first().getByRole('link', { name: /^Source/ }).first()).toBeVisible()
  await expect(together(page).getByText('Ask your doctor or pharmacist before taking these together.')).toHaveCount(1)
  const moderate = together(page).getByText('1 less serious interaction')
  await expect(together(page).getByText('lists this pair as moderate')).toBeHidden()
  await moderate.click()
  await expect(together(page).getByText('lists this pair as moderate')).toBeVisible()
  await expect(together(page).getByRole('link', { name: 'Licence CC BY-NC-SA 4.0' })).toBeVisible()
  expect((await together(page).boundingBox())!.y).toBeLessThan((await items(page).first().boundingBox())!.y)
  await expect(page.getByTestId('together-announcement')).toHaveText('Taken together: 2 important, 1 other.')

  // it follows the list
  await page.getByRole('button', { name: 'Remove Brufen 400' }).click()
  await expect(important(page)).toHaveCount(0)
})

test('explains an ingredient taken twice', async ({ page }) => {
  await add(page, 'Dolo 650', 'Combiflam')
  await expect(important(page)).toContainText('Paracetamol is in more than one of these, so the amounts add up.')
  await expect(important(page)).toContainText('Dolo 650 + Combiflam')
})

test('flags a herb with a diabetes medicine', async ({ page }) => {
  await add(page, 'Glycomet GP 1', 'karela')
  const note = together(page).locator('.xc-finding.is-note')
  await expect(note).toContainText('may lower blood sugar')
  await expect(note).toContainText('Glycomet-GP 1 + Bitter gourd (karela)')
  await expect(note).toContainText('few reports or small studies')
})

test('keeps a moderate interaction behind one line', async ({ page }) => {
  await add(page, 'Thyronorm 50', 'Shelcal 500')
  await expect(together(page).getByText('1 less serious interaction')).toBeVisible()
  await expect(important(page)).toHaveCount(0)
  await expect(together(page)).not.toContainText('Nothing found')
  await together(page).getByText('1 less serious interaction').press('Enter')
  await expect(together(page).getByText('Less levothyroxine may be absorbed')).toBeVisible()
})

test('says nothing was found, without calling it safe', async ({ page }) => {
  await add(page, 'Amlong 5', 'Telma 40')
  await expect(together(page)).toContainText('Nothing found in the data we have. That does not mean there is no risk.')
  await expect(together(page)).not.toContainText(/\bsafe\b/i)
  await expect(together(page).getByText(/What we could not check \(\d\)/)).toBeVisible()
  await expect(together(page)).toContainText('DDInter 2.0')
})

test('says an unconfirmed item is not checked yet', async ({ page }) => {
  await add(page, 'Ecosprin 75', 'Combiflm')
  await expect(together(page)).toContainText('Not checked until you confirm: Combiflam')
  await expect(together(page)).not.toContainText('Nothing found')
  await items(page).nth(1).getByRole('button', { name: 'Yes, this is it' }).click()
  await expect(important(page)).toContainText('Ecosprin 75 + Combiflam')
  await expect(together(page)).not.toContainText('Not checked until you confirm')
})

test('says the check is incomplete when a list does not load', async ({ page, context }) => {
  await context.route('**/data/ddi.json*', (route) => route.abort())
  await add(page, 'Amlong 5', 'Telma 40')
  await expect(together(page)).toContainText('This check is not complete')
  await expect(together(page)).toContainText('database of medicine interactions')
  await expect(together(page)).not.toContainText('Nothing found')
  await context.unroute('**/data/ddi.json*')
  await together(page).getByRole('button', { name: 'Try again' }).click()
  await expect(together(page)).toContainText('Nothing found in the data we have')
})

test('checks together in Hindi', async ({ page }) => {
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await add(page, 'Dolo 650', 'Combiflam')
  const xc = page.getByRole('region', { name: 'साथ में लेने पर' })
  await expect(xc).toContainText('Paracetamol इनमें से एक से ज़्यादा चीज़ों में है')
  await expect(xc).toContainText('अपने आप बंद न करें')
})

test('has tap targets of 44 px and nothing sticking out at 320', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await add(page, 'Ecosprin 75', 'Brufen 400', 'Telma H')
  await expect(important(page)).toHaveCount(2)
  for (const summary of await together(page).locator('summary').all()) {
    if (!(await summary.evaluate((s) => (s.parentElement as HTMLDetailsElement).open))) await summary.click()
  }
  for (const control of await together(page).locator('summary, a, button').all()) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('says so when one medicine alone matches a banned combination', async ({ page }) => {
  await page.goto('/#list')
  const box = page.getByRole('combobox')
  await box.fill('Sinarest LP New')
  await box.press('Enter')
  const section = page.getByRole('region', { name: 'Taken together' })
  await expect(section).toContainText('This matches a combination that the Government of India has banned.')
  await expect(section).toContainText('S.O. 3388(E)')
  await expect(section).not.toContainText('Nothing found')
})
