import { expect, test, type Page } from '@playwright/test'

const input = (page: Page) => page.getByRole('combobox')
const items = (page: Page) => page.getByTestId('item')

async function type(page: Page, text: string) {
  await input(page).fill(text)
  await input(page).press('Enter')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('adds a known brand by autocomplete with the keyboard', async ({ page }) => {
  await input(page).pressSequentially('Combifl')
  const first = page.getByRole('option').first()
  await expect(first).toContainText('Combiflam')
  await expect(first).toContainText('Ibuprofen 400 mg + Paracetamol 325 mg')
  await input(page).press('ArrowDown')
  await expect(first).toHaveAttribute('aria-selected', 'true')
  await input(page).press('Enter')
  await expect(items(page)).toHaveCount(1)
  await expect(items(page).getByRole('heading', { level: 3 })).toHaveText('Combiflam')
  await expect(items(page)).toContainText('In each tablet')
  await expect(items(page)).toContainText('Ibuprofen 400 mg')
  await expect(input(page)).toHaveValue('')

  await type(page, 'Combiflam')
  await expect(page.getByText('already on your parchi')).toBeVisible()
  await expect(items(page)).toHaveCount(1)

  await items(page).getByRole('button', { name: 'Remove Combiflam' }).click()
  await expect(items(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(items(page)).toHaveCount(1)
})

test('asks to confirm a misspelling in one tap', async ({ page }) => {
  await type(page, 'Combiflm')
  const item = items(page)
  await expect(item).toContainText('Not confirmed yet')
  const ask = item.getByRole('group', { name: 'Is this what you take?' })
  await expect(ask).toContainText('Combiflam')
  await expect(ask).toContainText('Paracetamol')
  // the full breakdown waits for the answer
  await expect(item.locator('.comp')).toHaveCount(0)
  await ask.getByRole('button', { name: 'Yes, this is it' }).click()
  await expect(item).not.toContainText('Not confirmed yet')
  await expect(item).toContainText('Ibuprofen')
})

test('asks which strength when none was typed', async ({ page }) => {
  await type(page, 'Dolo')
  const ask = items(page).getByRole('group', { name: 'Which strength do you take?' })
  await expect(ask).toContainText('Most common')
  await ask.getByRole('button', { name: /^Dolo 500/ }).click()
  await expect(items(page).getByRole('heading', { level: 3 })).toHaveText('Dolo 500')
  await expect(items(page)).toContainText('Paracetamol 500 mg')
  await expect(items(page)).not.toContainText('Not confirmed yet')
})

test('keeps an unknown item and suggests typing the ingredients', async ({ page }) => {
  await type(page, 'zzqxv blorp')
  await expect(items(page)).toContainText('We could not identify this.')
  await expect(items(page)).toContainText('Paracetamol 500 + Caffeine 65')
  await expect(items(page).getByRole('heading', { level: 3 })).toHaveText('zzqxv blorp')
  await type(page, 'Paracetamol 500 + Caffeine 65')
  await expect(items(page)).toHaveCount(2)
  await expect(items(page).nth(1)).toContainText('Caffeine 65 mg')
})

test('lists similar names without choosing one for a name we do not have', async ({ page }) => {
  await type(page, 'Zedacuf Plus')
  const item = items(page)
  await expect(item).toContainText('We don’t have this name.')
  await expect(item).toContainText('Similar names:')
  await expect(item.locator('.choice').first()).toBeVisible()
  await expect(item).not.toContainText('We read')
  await expect(item.getByRole('heading', { level: 3 })).toHaveText('Zedacuf Plus')
  await expect(item.getByRole('button', { name: 'Yes, this is it' })).toHaveCount(0)
  await expect(item.locator('.choice:focus')).toHaveCount(0)
})

test('shows a plain generic name without asking', async ({ page }) => {
  await type(page, 'paracetamol')
  await expect(items(page)).toContainText('Strength not given')
  await expect(items(page)).not.toContainText('Not confirmed yet')
})

test('adds several items from a pasted list', async ({ page }) => {
  await input(page).focus()
  await page.evaluate(() => {
    const data = new DataTransfer()
    data.setData('text/plain', 'Dolo 650 1-0-1\nCombiflam\nPan 40 before food')
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  })
  await expect(items(page)).toHaveCount(3)
  await expect(items(page).getByRole('heading', { level: 3 })).toHaveText(['Dolo 650', 'Combiflam', 'PAN 40'])
})

test('switches to Hindi and remembers it', async ({ page }) => {
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('आप कौन सी दवा लेते हैं?')
  await page.getByRole('button', { name: 'Dolo 650 जोड़ें' }).click()
  await expect(items(page)).toContainText('हर गोली में')
  await expect(items(page)).toContainText('Paracetamol')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
})

test('has no sideways scrolling at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(await overflow()).toBe(0)
  for (const name of ['Dolo 650', 'Combiflam', 'Dolo', 'zzqxvblorpzzqxvblorpzzqxvblorpzzqxvblorp']) await type(page, name)
  await expect(items(page)).toHaveCount(4)
  await expect(page.getByText('Looking it up')).toHaveCount(0)
  expect(await overflow()).toBe(0)
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  expect(await overflow()).toBe(0)
  await input(page).fill('a')
  await expect(page.getByRole('option').first()).toBeVisible()
  expect(await overflow()).toBe(0)
})

test('keeps other choices closed until asked, and collapses after none of these', async ({ page }) => {
  await type(page, 'Combiflm')
  const item = items(page)
  await expect(item.getByRole('button', { name: /Robiflam/ })).toHaveCount(0)
  const no = item.getByRole('button', { name: 'No, something else' })
  await expect(no).toHaveAttribute('aria-expanded', 'false')
  await no.click()
  await expect(item.locator('.choice').first()).toBeVisible()
  await item.getByRole('button', { name: 'None of these' }).click()
  await expect(item).toContainText('We could not identify this.')
  await expect(item).toContainText('Paracetamol 500 + Caffeine 65')
  await expect(item.locator('.choice')).toHaveCount(0)
  await expect(item).not.toContainText('2022')
})

test('keeps the input in view on a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 })
  for (const name of ['Dolo 650', 'Combiflam', 'Pan 40', 'Ascoril']) await type(page, name)
  await expect(items(page)).toHaveCount(4)
  // The page grows as items are identified, so keep scrolling until there is room to move.
  await expect(async () => {
    await page.mouse.wheel(0, 600)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
  }).toPass()
  await expect(input(page)).toBeInViewport()
})

test('shows what is in Triphala, with the batch recipe tucked away', async ({ page }) => {
  await type(page, 'Triphala')
  const item = items(page)
  await expect(item.getByRole('heading', { level: 3 })).toHaveText('Triphala churna')
  for (const herb of ['Haritaki', 'Bibhitaki', 'Amla']) await expect(item).toContainText(herb)
  await expect(item).toContainText('33.3%')
  await expect(item.getByText('1 part').first()).toBeHidden()
  await item.getByText('Traditional batch recipe').click()
  await expect(item.getByText('1 part').first()).toBeVisible()
  const source = item.getByRole('link', { name: /^Source/ })
  await expect(source).toHaveAttribute('target', '_blank')
  await expect(source).toHaveAttribute('rel', /noopener/)
})

test('shows a product from its label, with minerals apart and a long list closed', async ({ page }) => {
  await type(page, 'Liv.52')
  const item = items(page)
  await expect(item).toContainText('Made by Himalaya')
  await expect(item).toContainText('Minerals and metals in it')
  await expect(item).toContainText('Do not read them as a dose')
  const rows = item.locator('.comp > .comp-lines > li')
  await expect(rows).toHaveCount(8)
  await item.getByRole('button', { name: /^Show all/ }).click()
  expect(await rows.count()).toBeGreaterThan(8)
})

test('asks which plant Brahmi is', async ({ page }) => {
  await type(page, 'brahmi')
  const ask = items(page).getByRole('group', { name: 'Which plant is it?' })
  await expect(ask).toContainText('Check the label')
  await expect(ask).toContainText('Centella asiatica')
  await ask.getByRole('button', { name: /Bacopa monnieri/ }).click()
  await expect(items(page)).toContainText('Well-known active compounds')
  await expect(items(page)).toContainText('Bacoside A')
  await expect(items(page)).not.toContainText('Not confirmed yet')
})

test('says when it knows the herb but not the product', async ({ page }) => {
  await type(page, 'Dabur Ashwagandha churna')
  const item = items(page)
  await expect(item).toContainText('but not this product')
  await item.getByRole('button', { name: 'Yes, this is it' }).click()
  await expect(item).toContainText('but not this product')
  await expect(item).toContainText('Withania somnifera')
})

test('takes a Hindi herb name', async ({ page }) => {
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await type(page, 'अश्वगंधा')
  const item = items(page)
  await expect(item.getByRole('heading', { level: 3 })).toHaveText('अश्वगंधा')
  await expect(item).toContainText('Withania somnifera')
  await expect(item).toContainText('जड़')
  await expect(item).toContainText('Withaferin A')
})

test('still checks medicines when the Ayurveda list cannot load', async ({ page, context }) => {
  await context.route('**/data/ayurveda.json', (route) => route.abort())
  await page.reload()
  await expect(page.getByText('only medicines are being checked')).toBeVisible()
  await type(page, 'Combiflam')
  await expect(items(page)).toContainText('Ibuprofen 400 mg')
})
