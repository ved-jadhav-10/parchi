import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')

interface Violation { id: string; impact: string; help: string; nodes: { target: string[] }[] }

/** Serious and critical problems, as short lines; the rest are printed to be read. */
async function check(page: Page, screen: string) {
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: AXE })
  const violations = await page.evaluate(async () => {
    const { axe } = window as unknown as { axe: { run(): Promise<{ violations: Violation[] }> } }
    return (await axe.run()).violations
  })
  const line = (v: Violation) => `${screen}: ${v.id} (${v.impact}) ${v.help}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`
  for (const v of violations) if (!['serious', 'critical'].includes(v.impact)) console.log(line(v))
  expect.soft(violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map(line)).toEqual([])
}

const input = (page: Page) => page.getByRole('combobox')
async function add(page: Page, text: string) {
  await input(page).fill(text)
  await input(page).press('Enter')
}

for (const [language, button] of [['en', 'English'], ['hi', 'हिन्दी']]) {
  test(`every screen passes axe in ${language}`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto('/#list')
    await page.getByRole('button', { name: button }).click()
    await check(page, 'empty')

    await input(page).pressSequentially('Combifl')
    await expect(page.getByRole('option').first()).toBeVisible()
    await input(page).press('ArrowDown')
    await check(page, 'suggestions')
    await input(page).fill('')

    await add(page, 'Combiflm')
    await expect(page.getByTestId('item').locator('.ask')).toBeVisible()
    await check(page, 'confirm card')

    for (const name of ['Ecosprin 75', 'Warf 5', 'Ashwagandha', 'Triphala', 'qwzx']) await add(page, name)
    await expect(page.getByTestId('item')).toHaveCount(6)
    await expect(page.locator('.is-pending')).toHaveCount(0)
    await expect(page.locator('.xc[aria-busy="false"]')).toBeVisible()
    await page.locator('details').evaluateAll((all) => all.forEach((d) => d.setAttribute('open', '')))
    await check(page, 'full list')

    await page.locator('.slip-actions button').nth(1).click()
    await expect(page.getByTestId('item')).toHaveCount(0)
    await check(page, 'after clearing')

    await page.locator('.scan-open').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await check(page, 'scan dialog')
    await page.getByTestId('scan-file').setInputFiles('tests/fixtures/scan/prescription.pdf')
    await expect(page.getByTestId('scan-item').first()).toBeVisible({ timeout: 30_000 })
    await check(page, 'scan results')
    await page.keyboard.press('Escape')
    await expect(page.locator('.scan-open')).toBeFocused()

    await page.locator('.footer-links a').click()
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    await check(page, 'sources')
  })
}

test('a long "Taken together" part offers a way to the list', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/#list')
  await add(page, 'Ecosprin 75')
  await add(page, 'Combiflam')
  await add(page, 'Warf 5')
  await add(page, 'Turmeric')
  await add(page, 'Garlic')
  await page.getByRole('button', { name: 'Go to the list' }).click()
  await expect(page.locator('#slip-list')).toBeFocused()
  await expect(page.getByTestId('item').first()).toBeInViewport()
  // one line of herb advice, however many herb findings
  await expect(page.locator('.xc').getByText('Tell your doctor or pharmacist that you take both')).toHaveCount(1)
})

test('each side effects part is named after its medicine', async ({ page }) => {
  await page.goto('/#list')
  await add(page, 'Ecosprin 75')
  await add(page, 'Warf 5')
  await expect(page.getByRole('region', { name: 'Side effects: Ecosprin 75' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Side effects: Warf 5' })).toBeVisible()
})

test('a pasted list is announced once', async ({ page }) => {
  await page.goto('/#list')
  await input(page).evaluate((el) => {
    const data = new DataTransfer()
    data.setData('text', 'Dolo 650\nCombiflam\nTriphala')
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
  })
  await expect(page.locator('.ask-column').getByText('3 items added.')).toBeAttached()
})
