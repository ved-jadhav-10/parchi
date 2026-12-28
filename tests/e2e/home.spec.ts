import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')

const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const HOME = 'Know what is in the medicines you take.'
const LIST = 'What do you take?'
const items = (page: Page) => page.getByTestId('item')

async function add(page: Page, text: string) {
  await page.getByRole('combobox').fill(text)
  await page.getByRole('combobox').press('Enter')
}
/** Text under 16px, apart from what is raised or lowered in a formula. */
const smallText = (page: Page, within: string) =>
  page.locator(within).evaluate((root) =>
    [...root.querySelectorAll('*')]
      .filter((el) => !el.closest('.visually-hidden, sub, sup') && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
      .map((el) => el.textContent),
  )
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const check = (page: Page) => page.getByRole('link', { name: 'Check what you take' }).first()

test('the bare address shows the home page, without fetching the brand list first', async ({ page }) => {
  await page.goto('/')
  await expect(h1(page)).toHaveText(HOME)
  expect(await page.locator('link[rel=preload]').count()).toBe(0)
  await page.goto('/#list')
  await page.reload()
  await expect(h1(page)).toHaveText(LIST)
  await expect(page.locator('link[rel=preload][href*="brands.json"]')).toHaveCount(1)
})

test('a saved list goes straight to the list', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('parchi.list', JSON.stringify({ v: 1, items: [{ raw: 'Dolo 650' }] })))
  await page.goto('/')
  await expect(page).toHaveURL(/#list$/)
  await expect(items(page)).toContainText('Paracetamol 650 mg')
})

test('a list carried over a reload goes straight to the list', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('parchi.carry', JSON.stringify({ status: 'off', list: JSON.stringify({ v: 1, items: [{ raw: 'Combiflam' }] }) })))
  await page.goto('/')
  await expect(page).toHaveURL(/#list$/)
  await expect(items(page)).toHaveCount(1)
})

test('the list opens from the hero, at its top, and survives a visit home', async ({ page }) => {
  await page.goto('/')
  await check(page).click()
  await expect(h1(page)).toHaveText(LIST)
  await expect(h1(page)).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await add(page, 'Dolo 650')
  await expect(items(page)).toContainText('Paracetamol 650 mg')

  await page.getByRole('link', { name: 'Parchi home' }).click()
  await expect(h1(page)).toHaveText(HOME)
  await expect(h1(page)).toBeFocused()
  await check(page).click()
  await expect(items(page)).toHaveCount(1)
})

test('going back returns to the same place and link', async ({ page }) => {
  await page.goto('/')
  const link = page.locator('#home-cta-sources')
  await link.scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  const y = await page.evaluate(() => scrollY)
  await link.click()
  await expect(h1(page)).toHaveText('Where this information comes from')
  await page.goBack()
  await expect(h1(page)).toHaveText(HOME)
  await expect(link).toBeFocused()
  await expect.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(60)
})

test('section links land on their card from above and from below', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.locator('.home-stack')).toHaveAttribute('data-stack', 'on')
  const landed = async (id: string) => {
    await expect(page.locator(`#${id} h2`)).toBeFocused()
    await expect(page.locator(`#${id} h2`)).toBeInViewport()
    // not covered by a later card
    await expect
      .poll(() => page.locator(`#${id} h2`).evaluate((el) => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.left + 5, r.top + r.height / 2))
      }))
      .toBe(true)
  }
  const footer = page.getByRole('navigation', { name: 'Footer' })
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'How it works' }).click()
  await landed('how')
  await page.locator('.home-footer').scrollIntoViewIfNeeded()
  await footer.getByRole('link', { name: 'How it works' }).click()
  await landed('how')
  // again, with the address already saying so
  await page.locator('.home-footer').scrollIntoViewIfNeeded()
  await footer.getByRole('link', { name: 'How it works' }).click()
  await landed('how')
  await footer.getByRole('link', { name: 'What it shows' }).click()
  await landed('shows')
  await page.goto('/#compare')
  await landed('compare')
})

test('the language can be switched', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await expect(h1(page)).toHaveText('जानें कि आपकी दवाओं में क्या है।')
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await page.reload()
  await expect(h1(page)).toHaveText('जानें कि आपकी दवाओं में क्या है।')
})

test('the menu works on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav).toBeHidden()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(nav).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(nav).toBeHidden()
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await nav.getByRole('link', { name: 'What it shows' }).click()
  await expect(nav).toBeHidden()
  await expect(page.locator('#shows h2')).toBeInViewport()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await nav.getByRole('link', { name: 'Open Parchi' }).click()
  await expect(h1(page)).toHaveText(LIST)
})

test('the comparison moves with the keyboard, and stacks on a phone', async ({ page }) => {
  await page.goto('/')
  const range = page.getByRole('slider')
  await range.focus()
  await range.press('ArrowRight')
  await expect(range).toHaveValue('55')
  await expect(range).toHaveAttribute('aria-valuetext', 'Showing more of the list as typed')
  await range.press('Home')
  await expect(range).toHaveValue('0')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(range).toBeHidden()
  await expect(page.locator('.home-compare__panel--after')).toHaveCSS('clip-path', 'none')
})

test('the figures are printed as they are, and cards do not stack with less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.locator('.home-figures').scrollIntoViewIfNeeded()
  const { brands, interactions, ayurveda } = JSON.parse(readFileSync('src/features/sources/facts.json', 'utf8'))
  const n = (value: number) => value.toLocaleString('en-IN')
  await expect(page.getByTestId('figure')).toHaveText([n(brands.entries), n(interactions.pairs), n(ayurveda.herbs + ayurveda.recipes + ayurveda.products), '0'])
  await expect(page.locator('.home-stack')).toHaveAttribute('data-stack', 'off')
})

test('with data saver on, the list is not fetched ahead', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  await page.goto('/')
  await check(page).hover()
  await page.waitForTimeout(1500)
  await expect(page.locator('.my-list')).toHaveCount(0)
})

test('the list is got ready while the home page is shown', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.my-list')).toHaveCount(1)
  await expect(page.locator('.my-list')).toBeHidden()
  await expect(h1(page)).toHaveCount(1)
})

test('nothing runs off the side', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  for (const language of ['English', 'हिन्दी']) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: language }).click()
    for (const width of [320, 390, 768, 1000, 1440]) {
      await page.setViewportSize({ width, height: 844 })
      await expect.poll(() => sideways(page), `${language} ${width}`).toBe(0)
    }
  }
})

test('on a phone, no text is under 16px, and links and buttons are big enough to tap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  expect(await smallText(page, '.home-page')).toEqual([])
  const tiny = await page.locator('.home-page').evaluate((root) =>
    [...root.querySelectorAll('a, button')]
      .map((el) => ({ text: el.textContent || el.getAttribute('aria-label'), box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 43.5 || box.height < 43.5))
      .map(({ text }) => text),
  )
  expect(tiny).toEqual([])
  await page.goto('/#list')
  await add(page, 'Dolo 650')
  await expect(items(page)).toContainText('Paracetamol 650 mg')
  expect(await smallText(page, '.page')).toEqual([])
  await page.goto('/#sources')
  await expect(h1(page)).toHaveText('Where this information comes from')
  expect(await smallText(page, '.page')).toEqual([])
})

test('text at twice the size still fits the width', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    await expect.poll(() => sideways(page), `${width}`).toBe(0)
  }
})

for (const [language, button] of [['en', 'English'], ['hi', 'हिन्दी']]) {
  for (const [screen, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
    test(`the home page passes axe in ${language} on a ${screen}`, async ({ page }) => {
      // the lines and counts stand still, so that every screen is measured as it ends up
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await page.getByRole('button', { name: button }).click()
      await expect(page.locator('.my-list')).toHaveCount(1)
      await page.addScriptTag({ content: AXE })
      const violations = await page.evaluate(async () => {
        const { axe } = window as unknown as { axe: { run(): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }
        return (await axe.run()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)
      })
      expect(violations).toEqual([])
    })
  }
}
