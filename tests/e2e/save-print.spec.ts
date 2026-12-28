import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const items = (page: Page) => page.getByTestId('item')
const keep = (page: Page) => page.getByRole('checkbox', { name: 'Keep this list on this device' })
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('parchi.list'))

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

test('saves only when asked, brings the list back, and deletes it at once', async ({ page }) => {
  await expect(keep(page)).not.toBeChecked()
  await add(page, 'Dolo 650', 'Combiflm')
  expect(await stored(page)).toBeNull()
  await keep(page).check()
  await page.reload()
  await expect(keep(page)).toBeChecked()
  await expect(items(page)).toHaveCount(2)
  await expect(items(page).first().locator('.comp')).toContainText('Paracetamol')
  // the guess is still a question
  await expect(items(page).nth(1).getByRole('button', { name: 'Yes, this is it' })).toBeVisible()
  await items(page).nth(1).getByRole('button', { name: 'Yes, this is it' }).click()
  await expect.poll(() => stored(page)).toContain('"name":"Combiflam"')
  await page.reload()
  await expect(items(page).nth(1).locator('.comp')).toContainText('Ibuprofen')
  await keep(page).uncheck()
  expect(await stored(page)).toBeNull()
  await page.reload()
  await expect(items(page)).toHaveCount(0)
  await expect(keep(page)).not.toBeChecked()
})

test('asks again when the saved contents are not the current ones', async ({ page }) => {
  await add(page, 'Dolo 650')
  await keep(page).check()
  await expect.poll(() => stored(page)).toContain('"contents"')
  await page.evaluate(() => localStorage.setItem('parchi.list', localStorage.getItem('parchi.list')!.replace(/"contents":"[^"]+"/, '"contents":"old"')))
  await page.reload()
  await expect(items(page).first()).toContainText('does not match what was saved')
  await expect(items(page).first().getByRole('button', { name: 'Yes, this is it' })).toBeVisible()
  await expect(items(page).first().locator('.comp')).toHaveCount(0)
})

test('clears with undo, and clearing empties what is saved', async ({ page }) => {
  await add(page, 'Dolo 650', 'Combiflam')
  await keep(page).check()
  await page.getByRole('button', { name: 'Clear list' }).click()
  await expect(items(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  await expect.poll(() => stored(page)).toBe('{"v":1,"items":[]}')
  await page.keyboard.press('Enter')
  await expect(items(page)).toHaveCount(2)
  await expect.poll(() => stored(page)).toContain('Combiflam')
})

test('works when storage is blocked or full, and says so', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full')
    }
  })
  await page.reload()
  await add(page, 'Dolo 650')
  await keep(page).click()
  await expect(keep(page)).not.toBeChecked()
  await expect(page.getByText('Could not save.')).toBeVisible()
  await expect(items(page)).toHaveCount(1)
})

test('says the saved copy is older when a later change cannot be saved', async ({ page }) => {
  await add(page, 'Dolo 650')
  await keep(page).check()
  await expect.poll(() => stored(page)).toContain('"contents"')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full')
    }
  })
  await add(page, 'Combiflam')
  await expect(page.getByText('saved copy on this device is older than the list')).toBeVisible()
})

test('copes with broken and newer saved data', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('parchi.list', '{oops'))
  await page.reload()
  await expect(page.getByText('could not be read, so it was removed')).toBeVisible()
  expect(await stored(page)).toBeNull()
  await page.evaluate(() => localStorage.setItem('parchi.list', '{"v":9}'))
  await page.reload()
  await add(page, 'Dolo 650')
  await expect(page.getByText('newer version of Parchi')).toBeVisible()
  await expect(keep(page)).toBeDisabled()
  expect(await stored(page)).toBe('{"v":9}')
})

test('two tabs do not write over each other', async ({ page, context }) => {
  await add(page, 'Dolo 650')
  await keep(page).check()
  await expect.poll(() => stored(page)).toContain('"contents"')
  const other = await context.newPage()
  await other.goto('/#list')
  await expect(items(other)).toHaveCount(1)
  await add(other, 'Combiflam')
  await expect(page.getByText('changed in another tab')).toBeVisible()
  await add(page, 'Telma 40')
  expect(await stored(page)).toContain('Combiflam')
  expect(await stored(page)).not.toContain('Telma')
  await page.getByRole('button', { name: 'Show the saved list' }).click()
  await expect(items(page)).toHaveCount(2)
  await expect(page.getByText('changed in another tab')).toHaveCount(0)
  // deleting in one tab is not undone by the other
  await keep(other).uncheck()
  await expect(page.getByText('deleted in another tab')).toBeVisible()
  await expect(keep(page)).not.toBeChecked()
  expect(await stored(page)).toBeNull()
})

test('the Sources page keeps the list, moves focus, and the back button works', async ({ page }) => {
  await add(page, 'Dolo 650')
  await page.getByRole('link', { name: 'Where this information comes from' }).click()
  const heading = page.getByRole('heading', { level: 1, name: 'Where this information comes from' })
  await expect(heading).toBeFocused()
  await expect(page).toHaveTitle('Where this information comes from - Parchi')
  const { brands } = JSON.parse(readFileSync('public/data/brands.json', 'utf8'))
  await expect(page.getByText(`${brands.length.toLocaleString('en-IN')} names`)).toBeVisible()
  await expect(page.getByText('Contains public sector information licensed under the Open Government Licence v3.0.')).toBeVisible()
  await page.goBack()
  await expect(items(page)).toHaveCount(1)
  await expect(page).toHaveTitle('Parchi')
  await expect(page.getByRole('link', { name: 'Where this information comes from' })).toBeFocused()
  await page.goForward()
  await expect(heading).toBeVisible()
  await page.getByRole('link', { name: 'Back to your list' }).click()
  await expect(items(page)).toHaveCount(1)
})

test('puts the sheet in the page only while printing', async ({ page }) => {
  await add(page, 'Ecosprin 75', 'Brufen 400', 'Thyronorm 50', 'Shelcal 500', 'Combiflm', 'zzqxv')
  await expect(page.locator('.xc-finding').first()).toBeVisible()
  await expect(page.locator('.print-sheet')).toHaveCount(0)
  await page.emulateMedia({ media: 'print' })
  const sheet = page.locator('.print-sheet')
  await expect(sheet).toBeVisible()
  await expect(page.locator('#root')).toBeHidden()
  await expect(sheet).toContainText('Not confirmed yet')
  await expect(sheet).toContainText('We could not identify this.')
  await expect(sheet.getByText(/less serious interaction/)).toBeVisible()
  await expect(sheet.getByText(/What we could not check/)).toBeVisible()
  await expect(sheet).toContainText('has not been reviewed by a clinician')
  await expect(sheet.locator('input, button:visible, details')).toHaveCount(0)
  await page.emulateMedia({ media: 'screen' })
  await expect(sheet).toHaveCount(0)
})
