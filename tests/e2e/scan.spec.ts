import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { textPdf, type Doc } from '../fixtures/scan/make'

const fixture = (name: string) => ({
  name,
  mimeType: name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
  buffer: readFileSync(`tests/fixtures/scan/${name}`),
})
const dialog = (page: Page) => page.getByRole('dialog')
const found = (page: Page) => page.getByTestId('scan-item')
const items = (page: Page) => page.getByTestId('item')
const open = (page: Page) => page.getByRole('button', { name: 'Scan a PDF or photo' }).click()
const pick = (page: Page, file: Parameters<ReturnType<Page['getByTestId']>['setInputFiles']>[0]) => page.getByTestId('scan-file').setInputFiles(file)
const results = (page: Page) => expect(dialog(page).getByRole('heading', { name: 'Tick what you take' })).toBeVisible({ timeout: 25_000 })

test.beforeEach(async ({ page }) => {
  await page.goto('/#list')
})

test('asks nothing of any other site, for a PDF, a scanned PDF or a photo', async ({ page, context, baseURL }) => {
  test.setTimeout(90_000)
  const asked: string[] = []
  const elsewhere: string[] = []
  const own = new URL(baseURL!).origin
  context.on('request', (r) => asked.push(r.url()))
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === own || url.protocol === 'data:' || url.protocol === 'blob:') return route.continue()
    elsewhere.push(url.href)
    return route.abort()
  })
  await page.reload()
  for (const name of ['prescription.pdf', 'scanned.pdf', 'bill.jpg']) {
    await open(page)
    await expect(dialog(page)).toContainText('Your file stays on this device.')
    await pick(page, fixture(name))
    await results(page)
    await dialog(page).getByRole('button', { name: 'Close' }).click()
  }
  // the readers' own files were seen, so a request elsewhere would have been too
  for (const part of ['pdf.worker', 'vendor/tesseract/worker.min.js', 'tesseract-core', 'eng.traineddata.gz']) {
    expect(asked.some((u) => u.includes(part)), part).toBe(true)
  }
  expect(elsewhere).toEqual([])
  expect(asked.filter((u) => u.startsWith('http') && new URL(u).origin !== own)).toEqual([])
})

test('fetches nothing of the scanner until it is used', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (r) => asked.push(r.url()))
  await page.reload()
  await expect(page.getByRole('combobox')).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(asked.filter((u) => /vendor\/|pdf|ocr|ScanDialog|tesseract/i.test(u))).toEqual([])
})

test('reads a typed prescription PDF and adds the ticked names', async ({ page }) => {
  await open(page)
  await pick(page, fixture('prescription.pdf'))
  await results(page)
  await expect(found(page)).toHaveCount(8)
  // a name printed without a number is offered, not ticked
  await expect(found(page).filter({ hasText: 'Becosules' }).getByRole('checkbox')).not.toBeChecked()
  const dolo = found(page).filter({ hasText: 'Dolo 650' })
  await expect(dolo.getByRole('checkbox')).toBeChecked()
  await expect(dolo).toContainText('Line read: Tab. Dolo 650 1-0-1 x 5 days')
  await expect(dolo).toContainText('Paracetamol 650 mg')
  // nobody's name, and nothing but the medicine lines
  for (const text of ['Testkumar', 'Sample, MBBS', 'water']) await expect(dialog(page)).not.toContainText(text)
  await dolo.getByRole('checkbox').uncheck()
  await dialog(page).getByRole('button', { name: 'Add ticked (5)' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(items(page)).toHaveCount(5)
  await expect(page.locator('#slip-title')).toBeFocused()
  await expect(items(page).filter({ hasText: 'Dolo' })).toHaveCount(0)
})

test('ticks nothing from a photo, and shows each line beside its name', async ({ page }) => {
  await open(page)
  await pick(page, fixture('bill.jpg'))
  await results(page)
  await expect(found(page)).toHaveCount(10)
  await expect(found(page).getByRole('checkbox', { checked: true })).toHaveCount(0)
  await expect(found(page).getByRole('img', { name: 'This line in your picture' })).toHaveCount(10)
  await expect(dialog(page).getByRole('button', { name: 'Add ticked (0)' })).toBeDisabled()
  await expect(dialog(page)).not.toContainText('Testwala')
  await found(page).filter({ hasText: 'Dolo 650' }).getByRole('checkbox').check()
  await dialog(page).getByRole('button', { name: 'Add ticked (1)' }).click()
  await expect(items(page)).toHaveCount(1)
  await expect(items(page)).toContainText('Paracetamol 650 mg')

  // nothing of the last file is kept
  await open(page)
  await expect(found(page)).toHaveCount(0)
  await expect(dialog(page).getByRole('button', { name: 'Choose a file' })).toBeVisible()
})

test('lists the medicine on a strip once, not again by what is in it', async ({ page }) => {
  await open(page)
  await pick(page, fixture('strip.jpg'))
  await results(page)
  await expect(found(page)).toHaveCount(1)
  await expect(found(page)).toContainText('Dolo 650')
  await expect(found(page).getByRole('checkbox')).not.toBeChecked()
})

test('leaves a doubtful name unticked and asks about it once added', async ({ page, browser }) => {
  const rx: Doc = { id: 'doubt', width: 600, truth: [], html: '<body style="font:18px Arial"><p>Rx</p><p>Tab. Combiflm 1-0-1 after food</p>' }
  await open(page)
  await pick(page, { name: 'doubt.pdf', mimeType: 'application/pdf', buffer: await textPdf(browser, rx) })
  await results(page)
  await expect(found(page)).toContainText('Not confirmed yet')
  await expect(found(page).getByRole('checkbox')).not.toBeChecked()
  await found(page).getByRole('checkbox').check()
  await dialog(page).getByRole('button', { name: 'Add ticked (1)' }).click()
  await expect(items(page).getByRole('group', { name: 'Is this what you take?' })).toContainText('Combiflam')
})

for (const [kind, ink, paper] of [['clean', '#000', '#fff'], ['low contrast', '#777', '#ccc']]) {
  test(`reads a small block of text on a large blank page, ${kind}`, async ({ page, browser }) => {
    const shot = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1280, height: 720 } })
    await shot.setContent(`<body style="font:20px Arial;padding:40px;line-height:2;color:${ink};background:${paper}">Dolo 650<br>Pan 40 Tab<br>Telma 40</body>`)
    const buffer = await shot.screenshot({ type: 'jpeg', quality: 80 })
    await shot.close()
    await open(page)
    await pick(page, { name: 'corner.jpg', mimeType: 'image/jpeg', buffer })
    await results(page)
    await expect(found(page)).toHaveCount(3)
    for (const name of ['Dolo 650', 'PAN 40', 'Telma 40']) await expect(found(page).filter({ hasText: name }).first()).toBeVisible()
  })
}

test('says so when a picture cannot be read, and lists nothing', async ({ page }) => {
  await open(page)
  await pick(page, fixture('scribble.jpg'))
  await expect(dialog(page).getByRole('alert')).toContainText('Handwriting cannot be read.', { timeout: 25_000 })
  await expect(found(page)).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Type the name instead' }).click()
  await expect(dialog(page)).toHaveCount(0)
})

/** A PDF whose trailer asks for a password. */
const locked = () => {
  const key = '0'.repeat(64)
  return Buffer.from(
    `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n3 0 obj<</Filter/Standard/V 1/R 2/O<${key}>/U<${key}>/P -4>>endobj\ntrailer<</Root 1 0 R/Encrypt 3 0 R/ID[<00><00>]>>\n%%EOF`,
  )
}

test('explains a locked, broken, HEIC, oversized or unknown file', async ({ page }) => {
  await open(page)
  const cases: [string, Buffer, string][] = [
    ['a.pdf', locked(), 'locked with a password'],
    ['b.pdf', Buffer.from('%PDF-1.7 not really'), 'may be damaged'],
    ['c.jpg', Buffer.from([0xff, 0xd8, 1, 2, 3]), 'may be damaged'],
    ['d.heic', Buffer.from('\0\0\0\x18ftypheic\0\0\0\0', 'latin1'), 'HEIC'],
    ['e.docx', Buffer.from('PK\x03\x04whatever'), 'This kind of file cannot be read'],
    ['f.pdf', Buffer.concat([Buffer.from('%PDF-1.7'), Buffer.alloc(16 * 1024 * 1024)]), 'The limit is 15 MB'],
    // a PNG header that claims 10000 x 10000
    ['g.png', Buffer.from('89504e470d0a1a0a0000000d494844520000271000002710', 'hex'), 'too many pixels'],
  ]
  for (const [name, buffer, message] of cases) {
    await pick(page, { name, mimeType: 'application/octet-stream', buffer })
    await expect(dialog(page).getByRole('alert'), name).toContainText(message)
  }
})

test('can be cancelled while it reads', async ({ page, context }) => {
  // the English data never arrives
  await context.route('**/eng.traineddata.gz', () => {})
  await open(page)
  await pick(page, fixture('bill.jpg'))
  await expect(dialog(page).getByRole('progressbar')).toBeVisible()
  await expect(dialog(page).getByRole('status')).toHaveText(/Getting the text reader ready|Reading/)
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Choose a file' })).toBeVisible()
  await pick(page, fixture('prescription.pdf'))
  await results(page)
})

test('works from the keyboard and gives focus back', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Scan a PDF or photo' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(dialog(page).getByRole('heading')).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(dialog(page).getByRole('button', { name: 'Choose a file' })).toBeFocused()
  const chooser = page.waitForEvent('filechooser')
  await page.keyboard.press('Enter')
  await (await chooser).setFiles(fixture('prescription.pdf'))
  await results(page)
  await expect(dialog(page).getByRole('heading', { name: 'Tick what you take' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(button).toBeFocused()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true })

  test('offers the camera or a file, with nothing running off the side', async ({ page }) => {
    const overflow = () => page.evaluate(() => {
      const box = document.querySelector('dialog')
      return [document.documentElement.scrollWidth - document.documentElement.clientWidth, box ? box.scrollWidth - box.clientWidth : 0]
    })
    for (const language of ['English', 'हिन्दी']) {
      await page.getByRole('button', { name: language }).click()
      expect(await overflow()).toEqual([0, 0])
      await page.locator('.scan-open').click()
      await expect(page.getByTestId('scan-camera')).toHaveAttribute('capture', 'environment')
      await expect(dialog(page).locator('.scan-actions button')).toHaveCount(2)
      expect(await overflow()).toEqual([0, 0])
      await pick(page, fixture('bill.jpg'))
      await expect(found(page).first()).toBeVisible({ timeout: 25_000 })
      expect(await overflow()).toEqual([0, 0])
      const small = await dialog(page).locator('button, label').evaluateAll((all) =>
        all.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent),
      )
      expect(small).toEqual([])
      await page.keyboard.press('Escape')
    }
  })
})
