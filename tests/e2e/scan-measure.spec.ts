// Counts what a scan finds on the made-up samples. Not part of the normal run:
//   SCAN_MEASURE=1 npx playwright test scan-measure                    the samples the rules were worked out on
//   SCAN_MEASURE=1 SCAN_SET=heldout npx playwright test scan-measure   samples kept back from that work
import { expect, test, type Page } from '@playwright/test'
import { DOCS, photo, scannedPdf, SPOILS, textPdf, type Doc, type Truth } from '../fixtures/scan/make'
import { HELD_OUT } from '../fixtures/scan/heldout'

test.skip(!process.env.SCAN_MEASURE, 'set SCAN_MEASURE=1')
test.setTimeout(240_000)

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const stem = (s: string) => plain(s.split(/[\s-]/)[0])
const amounts = (s: string) => s.split('+').filter(Boolean).map(Number).sort((a, b) => a - b).join('+')

async function scan(page: Page, name: string, mimeType: string, buffer: Buffer) {
  await page.getByRole('button', { name: 'Scan a PDF or photo' }).click()
  await page.getByTestId('scan-file').setInputFiles({ name, mimeType, buffer })
  const done = page.locator('.scan-list, .scan-problem')
  await expect(done).toBeVisible({ timeout: 60_000 })
  const found = await page.getByTestId('scan-item').evaluateAll((items) =>
    items.map((e) => ({
      name: e.getAttribute('data-name')!,
      mg: e.getAttribute('data-mg')!,
      status: e.getAttribute('data-status')!,
      query: e.getAttribute('data-query')!,
      ticked: e.querySelector('input')!.checked,
    })),
  )
  await page.getByRole('button', { name: 'Close' }).click()
  return found
}

function score(truth: Truth[], found: Awaited<ReturnType<typeof scan>>) {
  const left = [...truth]
  const r = { lines: truth.length, found: 0, foundSure: 0, missed: 0, wrong: 0, wrongStrength: 0, ticked: 0, tickedWrong: 0, notes: [] as string[] }
  const extra = []
  for (const f of found) {
    if (f.ticked) r.ticked++
    const at = left.findIndex((t) => plain(t.name) === plain(f.name) && amounts(t.mg) === amounts(f.mg))
    if (at >= 0) {
      left.splice(at, 1)
      r.found++
      if (f.status === 'sure') r.foundSure++
    } else extra.push(f)
  }
  for (const f of extra) {
    const sameBrand = truth.some((t) => stem(t.name) === stem(f.name || f.query))
    if (sameBrand && f.name) r.wrongStrength++
    else r.wrong++
    if (f.ticked) r.tickedWrong++
    if (f.ticked) r.notes.push(`TICKED AND WRONG: "${f.query}" -> ${f.name} [${f.mg}]`)
    r.notes.push(`${sameBrand && f.name ? 'other strength' : 'wrong'}: read "${f.query}" -> ${f.name || '(not identified)'} [${f.mg}] ${f.status}`)
  }
  r.missed = left.length
  r.notes.push(...left.map((t) => `missed: ${t.name}`))
  return r
}

const KINDS = ['pdf', 'scanned', ...SPOILS] as const
const SAMPLES: Doc[] = process.env.SCAN_SET === 'heldout' ? HELD_OUT : DOCS

for (const kind of KINDS) {
  test(`measure ${kind}`, async ({ page, browser }) => {
    await page.goto('/#list')
    const total = { lines: 0, found: 0, foundSure: 0, missed: 0, wrong: 0, wrongStrength: 0, ticked: 0, tickedWrong: 0 }
    const notes: string[] = []
    for (const d of SAMPLES) {
      const buffer = kind === 'pdf' ? await textPdf(browser, d) : kind === 'scanned' ? await scannedPdf(browser, d) : await photo(browser, d, kind)
      const isPdf = kind === 'pdf' || kind === 'scanned'
      const { notes: n, ...r } = score(d.truth, await scan(page, `${d.id}.${isPdf ? 'pdf' : 'jpg'}`, isPdf ? 'application/pdf' : 'image/jpeg', buffer))
      for (const key of Object.keys(total) as (keyof typeof total)[]) total[key] += r[key]
      notes.push(...n.map((x) => `  ${d.id}: ${x}`))
    }
    console.log(`MEASURE ${kind} ${JSON.stringify(total)}\n${notes.join('\n')}`)
    expect(total.tickedWrong).toBe(0)
  })
}
