import { existsSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const items = (page: Page) => page.getByTestId('item')
const effects = (page: Page) => page.getByRole('region', { name: 'Side effects' })

async function add(page: Page, text: string) {
  const input = page.getByRole('combobox')
  await input.fill(text)
  await input.press('Enter')
}

/** Made-up effects, so the test does not depend on what the real file says. */
const FIXTURE = {
  schema: 1,
  terms: {
    test_sleepy: { en: 'Test sleepiness', hi: 'परीक्षण नींद' },
    test_ache: { en: 'Test stomach ache', hi: 'परीक्षण पेट दर्द' },
    test_stool: { en: 'Test black stools', hi: 'परीक्षण काला मल' },
  },
  items: {
    ibuprofen: { common: ['test_ache'], serious: ['test_stool'], careful: [], sources: [{ label: 'Test', url: 'https://example.org/1' }] },
    paracetamol: { common: ['test_ache', 'test_sleepy'], serious: [], careful: [], sources: [{ label: 'Test', url: 'https://example.org/2' }] },
  },
}

/** A made-up file stands in for this build's data, which the page would otherwise refuse as another release's. */
async function standIn(page: Page, json: unknown) {
  // once the list's own data is in, so that no check of it is cut off half way
  await expect(page.locator('.load-state')).toHaveCount(0)
  await page.evaluate(() => Object.defineProperty(crypto, 'subtle', { value: undefined }))
  await page.context().route('**/data/side_effects.json*', (route) => route.fulfill({ json }))
}

test.beforeEach(async ({ page }) => {
  await page.goto('/#list')
})

test('merges the side effects of a medicine with two ingredients', async ({ page }) => {
  await standIn(page, FIXTURE)
  await add(page, 'Combiflam')
  const fx = effects(page)
  await expect(fx.getByText('Get medical help if you notice:')).toBeVisible()
  await expect(fx.getByRole('listitem').filter({ hasText: 'Test black stools' })).toContainText('From Ibuprofen')
  await expect(fx.getByText('Test sleepiness')).toBeHidden()
  await fx.getByText('Common side effects and who should be careful').click()
  await expect(fx.getByRole('heading', { name: 'Common side effects' })).toBeVisible()
  await expect(fx.getByRole('listitem').filter({ hasText: 'Test stomach ache' })).toHaveText('Test stomach ache')
  await expect(fx.getByRole('listitem').filter({ hasText: 'Test sleepiness' })).toContainText('From Paracetamol')
  await expect(fx.getByText('The leaflet in the pack has the full list.')).toBeVisible()
})

test('shows side effects from the built file for a medicine', async ({ page }) => {
  test.skip(!existsSync('public/data/side_effects.json'), 'side_effects.json is not built yet')
  await add(page, 'Combiflam')
  const fx = effects(page)
  await fx.getByText('Common side effects and who should be careful').click()
  await expect(fx.getByRole('heading', { name: 'Common side effects' })).toBeVisible()
  await expect(fx.getByRole('link', { name: /^Source/ }).first()).toBeVisible()
})

test('says it has no data yet when the side effect file is not there', async ({ page, context }) => {
  await context.route('**/data/side_effects.json*', (route) => route.fulfill({ status: 404, body: '' }))
  await add(page, 'Combiflam')
  await expect(effects(page)).toContainText('We have no side effect data for Ibuprofen, Paracetamol yet.')
  await expect(effects(page)).not.toContainText('could not be loaded')
  await expect(items(page)).toContainText('Ibuprofen 400 mg')
})

test('says the side effects could not load when the network fails', async ({ page, context }) => {
  await context.route('**/data/side_effects.json*', (route) => route.abort())
  await add(page, 'Combiflam')
  await expect(effects(page)).toContainText('could not be loaded')
  await expect(effects(page)).not.toContainText('no side effect data')
})

test('shows a herb: serious problems open, the rest one tap away', async ({ page }) => {
  await add(page, 'Ashwagandha')
  const fx = effects(page)
  await expect(fx.getByText('Get medical help if you notice signs of:')).toBeVisible()
  await expect(fx.getByText('Liver damage')).toBeVisible()
  await expect(fx.getByText('Sleepiness')).toBeHidden()
  await fx.getByText('Reported effects and who should be careful').click()
  await expect(fx.getByRole('heading', { name: 'Side effects people have reported' })).toBeVisible()
  await expect(fx.getByRole('heading', { name: 'Who should be careful' })).toBeVisible()
  await expect(fx.getByText('Pregnant women')).toBeVisible()
  await expect(fx).not.toContainText('Common side effects')
})

test('puts the notice about a metal first and groups herbs in a mixture', async ({ page }) => {
  await add(page, 'Arogyavardhini vati')
  const notice = items(page).getByRole('region', { name: 'About what is in this' })
  await expect(notice.getByText('Contains a mercury ingredient.')).toBeVisible()
  // above the composition, so nobody has to scroll past a long recipe to see it
  const top = async (text: string) => (await items(page).getByText(text).first().boundingBox())!.y
  expect(await top('Contains a mercury ingredient.')).toBeLessThan(await top('Haritaki'))
  await expect(effects(page).getByText('single herbs, not about this mixture')).toBeVisible()
  await expect(items(page)).not.toContainText('neem oil')
})

test('keeps a long product short until asked', async ({ page }) => {
  await add(page, 'Liv.52')
  const yes = page.getByRole('button', { name: 'Yes, this is it' })
  await expect(items(page)).toContainText('Liv.52')
  if (await yes.isVisible()) await yes.click()
  const fx = effects(page)
  await fx.getByText('Herb by herb, and who should be careful').click()
  await expect(fx.getByText(/and \d+ more\. That does not mean/)).toBeVisible()
  const more = fx.getByRole('button', { name: 'Show more' })
  await more.click()
  await expect(fx.getByRole('button', { name: 'Show fewer' })).toBeVisible()
  await expect(fx.getByText(/and \d+ more\. That does not mean/)).toBeHidden()
})

test('says when there is no data, and nothing for an unconfirmed item', async ({ page }) => {
  await add(page, 'Tulsi')
  await expect(effects(page)).toContainText('We have no side effect data for Tulsi (holy basil). That does not mean it has none.')
  await add(page, 'Combiflm')
  await expect(items(page).nth(1)).toContainText('Not confirmed yet')
  await expect(effects(page)).toHaveCount(1)
})

test('shows side effects in Hindi', async ({ page }) => {
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await add(page, 'अश्वगंधा')
  const fx = page.getByRole('region', { name: 'साइड इफ़ेक्ट' })
  await expect(fx.getByText('लिवर को नुकसान')).toBeVisible()
  await fx.getByText('बताए गए साइड इफ़ेक्ट, और किसे सावधानी रखनी चाहिए').click()
  await expect(fx.getByRole('heading', { name: 'लोगों ने जो साइड इफ़ेक्ट बताए हैं' })).toBeVisible()
  await expect(fx.getByText('गर्भवती महिलाएँ')).toBeVisible()
})


test('does not promise common effects when there are none listed', async ({ page }) => {
  const { paracetamol } = FIXTURE.items
  const json = { ...FIXTURE, items: { paracetamol: { ...paracetamol, common: [], careful: ['test_ache'] } } }
  await standIn(page, json)
  await add(page, 'Dolo 650')
  const fx = effects(page)
  await expect(fx).not.toContainText('Common side effects')
  await fx.locator('summary').click()
  await expect(fx.getByText('We have no list of common side effects for this.')).toBeVisible()
})

test('says when the data is only for another form, in English and Hindi', async ({ page }) => {
  const json = { ...FIXTURE, items: { paracetamol: { ...FIXTURE.items.paracetamol, route: 'topical' } } }
  await standIn(page, json)
  await add(page, 'Dolo 650')
  const fx = effects(page)
  await expect(fx).toContainText(
    'Our side effect data for Paracetamol is only for another form of it (for example a cream), not for this one. That does not mean it has none.',
  )
  await expect(fx).not.toContainText('Test sleepiness')
  await expect(fx.locator('summary')).toHaveCount(0)

  await page.getByRole('button', { name: 'हिन्दी' }).click()
  const hindi = page.getByRole('region', { name: 'साइड इफ़ेक्ट' })
  await expect(hindi).toContainText('Paracetamol के साइड इफ़ेक्ट की जो जानकारी हमारे पास है, वह इसके किसी दूसरे रूप (जैसे क्रीम) की है, इस रूप की नहीं।')
  await expect(hindi).not.toContainText('परीक्षण')
})
