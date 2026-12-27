// Made-up scan samples: bills, typed prescriptions and strips, printed by the browser and then spoiled the way
// photos are. Every person, shop and number in them is invented and marked SAMPLE.
//
// Write the committed files again:  node --experimental-strip-types tests/fixtures/scan/make.ts
import { writeFileSync } from 'node:fs'
import { chromium, type Browser } from '@playwright/test'

/** A medicine printed on a sample: the name the app shows for it, and its amounts in mg as the data lists them. */
export interface Truth {
  name: string
  mg: string
}

export interface Doc {
  id: string
  width: number
  html: string
  truth: Truth[]
}

type Line = [printed: string, name: string, mg: string]

const truthOf = (lines: Line[]): Truth[] => lines.map(([, name, mg]) => ({ name, mg }))

const page = (font: string, body: string, extra = '') =>
  `<!doctype html><meta charset="utf-8"><style>
  body{margin:0;padding:28px;background:#fff;color:#111;font:16px/1.5 ${font}}
  h1{font-size:22px;margin:0} p{margin:4px 0} table{border-collapse:collapse;width:100%;margin:12px 0}
  th,td{text-align:left;padding:5px 8px} hr{border:0;border-top:1px solid #444}${extra}</style>${body}`

const header = (shop: string) =>
  `<h1>${shop}</h1><p>SAMPLE, 12 Nowhere Road, Testpur 400000. Phone: 00000 00000</p><p>GSTIN: 00SAMPLE0000X0Z0 &nbsp; D.L. No: SAMPLE-123</p><hr>`

const who = `<p>Patient Name: Asha Testwala (SAMPLE) &nbsp; Age: 54 &nbsp; Date: 01/02/2026</p><p>Doctor: Dr. R. Sample, MBBS</p>`

function bill(id: string, font: string, border: boolean, lines: Line[]): Doc {
  const rows = lines
    .map(([p], i) => `<tr><td>${i + 1}</td><td>${p}</td><td>SB${1000 + i * 37}</td><td>0${(i % 8) + 1}/28</td><td>${(i % 3) + 1}0</td><td>${(41.5 + i * 13).toFixed(2)}</td></tr>`)
    .join('')
  return {
    id,
    width: 760,
    truth: truthOf(lines),
    html: page(
      font,
      `${header('SAMPLE Medical Stores')}${who}<table><tr><th>No</th><th>Item Name</th><th>Batch</th><th>Exp</th><th>Qty</th><th>Amount</th></tr>${rows}</table><hr><p>Total Amount: 1234.00</p><p>Thank you, visit again</p>`,
      border ? 'td,th{border:1px solid #555}' : 'th{border-bottom:1px solid #333}',
    ),
  }
}

function prescription(id: string, font: string, lines: Line[]): Doc {
  return {
    id,
    width: 720,
    truth: truthOf(lines),
    html: page(
      font,
      `<h1>Dr. R. Sample, MBBS, MD</h1><p>SAMPLE Clinic, 4 Nowhere Street, Testpur</p><hr><p>Patient: Ravi Testkumar (SAMPLE), 47 M &nbsp; Date: 03/04/2026</p><p style="font-size:24px">Rx</p>${lines
        .map(([p]) => `<p style="margin:10px 0">${p}</p>`)
        .join('')}<hr><p>Advice: drink plenty of water. Review after 2 weeks.</p><p>Signature</p>`,
    ),
  }
}

function strip(id: string, font: string, brand: string, contents: string[], line: Line): Doc {
  return {
    id,
    width: 640,
    truth: [{ name: line[1], mg: line[2] }],
    html: page(
      font,
      `<div style="background:linear-gradient(105deg,#e9ecef,#c9ced4,#eef0f2);padding:26px;border-radius:14px">
       <p style="font-size:34px;font-weight:700;margin:0">${brand}</p>${contents.map((c) => `<p>${c}</p>`).join('')}
       <p style="font-size:13px">Dosage: As directed by the physician. Store below 30°C.</p>
       <p style="font-size:13px">Mfg. by: SAMPLE Laboratories Ltd. &nbsp; Batch: SMP01 &nbsp; Exp: 05/28</p></div>`,
    ),
  }
}

export const DOCS: Doc[] = [
  bill('bill-arial', 'Arial', false, [
    ['Dolo 650 Tablet 15\'s', 'Dolo 650', '650'],
    ['Augmentin 625 Duo Tab', 'Augmentin 625 Duo', '500+125'],
    ['PAN 40 Tab 15s', 'PAN 40', '40'],
    ['Telma 40', 'Telma 40', '40'],
    ['Ecosprin 75 14\'s', 'Ecosprin 75', '75'],
    ['Azithral 500 Tablet', 'Azithral 500', '500'],
    ['Montair LC Tab', 'Montair-LC', '5+10'],
    ['Zerodol SP', 'Zerodol-SP', '100+325+15'],
    ['Rantac 150', 'Rantac 150', '150'],
    ['Shelcal 500 Tab', 'Shelcal 500', '500+0'],
  ]),
  bill('bill-grid', 'Verdana', true, [
    ['COMBIFLAM TAB', 'Combiflam', '400+325'],
    ['STAMLO 5', 'Stamlo 5', '5'],
    ['METROGYL 400', 'Metrogyl 400', '400'],
    ['CYCLOPAM TAB', 'Cyclopam', '20+500'],
    ['LOSAR 50', 'Losar 50', '50'],
    ['ROSUVAS 10', 'Rosuvas 10', '10'],
    ['EMESET 4', 'Emeset 4', '4'],
    ['ZIFI 200', 'Zifi 200', '200'],
  ]),
  prescription('rx-times', 'Times New Roman', [
    ['Tab. Dolo 650 1-0-1 x 5 days', 'Dolo 650', '650'],
    ['Tab. Thyronorm 50 1-0-0 before food', 'Thyronorm 50mcg', '0.05'],
    ['Tab. Telma H 1-0-0', 'Telma H', '40+12.5'],
    ['Cap. Becosules 0-1-0 after food', 'Becosules', '10+10+3+0.015+100+50+1.5+0.1+150'],
    ['Tab. Allegra 120 0-0-1 x 10 days', 'Allegra 120mg', '120'],
    ['Tab. Concor 5 once daily', 'Concor 5', '5'],
    ['Tab. Januvia 100 1-0-0', 'Januvia 100mg', '100'],
    ['Tab. Storvas 20 at night', 'Storvas 20', '20'],
  ]),
  prescription('rx-georgia', 'Georgia', [
    ['1. Paracetamol 500 mg sos', 'Paracetamol', '500'],
    ['2. Tab Amlong 5 - 1 tab daily', 'Amlong', '5'],
    ['3. Tab Glycomet 500 1-0-1 after food', 'Glycomet', '500'],
    ['4. Tab. Met XL 50 1-0-0', 'Met XL 50', '47.5'],
    ['5. Tab. Repace 50 0-0-1', 'Repace 50', '50'],
    ['6. Tab. Meftal Spas sos', 'Meftal-Spas', '10+250'],
    ['7. Syp. Ascoril LS 5 ml three times a day', 'Ascoril LS', '30+50+1'],
    ['8. Tab. Ultracet 1-0-1 x 3 days', 'Ultracet', '37.5+325'],
  ]),
  prescription('rx-ayur', 'Calibri', [
    ['Triphala churna 1 tsp at night', 'Triphala churna', ''],
    ['Ashwagandha churna 1 tsp with milk', 'Ashwagandha', ''],
    ['Liv.52 2 tablets twice daily', 'Himalaya Liv.52 Tablet', ''],
    ['Tab. Cetzine 0-0-1', 'Cetzine', '10'],
    ['Tab. Nise 1-0-1 after food', 'Nise', '100'],
  ]),
  bill('bill-courier', 'Courier New', false, [
    ['SINAREST TAB', 'Sinarest', '1+5+125+60'],
    ['CLOPILET 75', 'Clopilet', '75'],
    ['ATORVA 10 TAB', 'Atorva', '10'],
    ['OMEZ 20 CAP', 'Omez', '20'],
    ['RAZO 20', 'Razo 20', '20'],
    ['TAXIM O 200', 'Taxim-O 200', '200'],
    ['HIFENAC P TAB', 'Hifenac-P', '100+325'],
    ['GABAPIN 300', 'Gabapin 300', '300'],
  ]),
  strip('strip-dolo', 'Arial', 'Dolo-650', ['Paracetamol Tablets IP 650 mg'], ['', 'Dolo 650', '650']),
  strip('strip-pan', 'Verdana', 'PAN 40', ['Pantoprazole Gastro-resistant Tablets IP', 'Each enteric coated tablet contains:', 'Pantoprazole Sodium IP eq. to Pantoprazole 40 mg'], ['', 'PAN 40', '40']),
  strip('strip-combiflam', 'Tahoma', 'Combiflam', ['Ibuprofen and Paracetamol Tablets IP', 'Each film coated tablet contains:', 'Ibuprofen IP ........ 400 mg', 'Paracetamol IP ........ 325 mg'], ['', 'Combiflam', '400+325']),
  strip('strip-telma', 'Trebuchet MS', 'Telma 40', ['Telmisartan Tablets IP 40 mg', '10 tablets'], ['', 'Telma 40', '40']),
]

export type Spoil = 'clean' | 'rotated' | 'blurred' | 'faint' | 'noisy' | 'jpeg' | 'all'
export const SPOILS: Spoil[] = ['clean', 'rotated', 'blurred', 'faint', 'noisy', 'jpeg', 'all']

async function shoot(browser: Browser, doc: Doc, scale: number): Promise<Buffer> {
  const tab = await browser.newPage({ viewport: { width: doc.width, height: 200 }, deviceScaleFactor: scale })
  await tab.setContent(doc.html)
  const png = await tab.screenshot({ fullPage: true })
  await tab.close()
  return png
}

/** A "photo" of the sample: the print, then what a phone does to it. */
export async function photo(browser: Browser, doc: Doc, spoil: Spoil, scale = 2, quality = 0.9): Promise<Buffer> {
  const png = await shoot(browser, doc, scale)
  const tab = await browser.newPage()
  const data = await tab.evaluate(
    async ({ source, spoil, quality }) => {
      const image = new Image()
      image.src = source
      await image.decode()
      const canvas = document.createElement('canvas')
      const margin = Math.round(image.width * 0.05)
      canvas.width = image.width + margin * 2
      canvas.height = image.height + margin * 2
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#d8d4cc'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      const is = (s: string) => spoil === s || spoil === 'all'
      ctx.translate(canvas.width / 2, canvas.height / 2)
      if (is('rotated')) ctx.rotate((3 * Math.PI) / 180)
      const filters = [is('blurred') ? `blur(${spoil === 'all' ? 1 : 1.6}px)` : '', is('faint') ? 'contrast(0.4) brightness(1.15)' : '']
      ctx.filter = filters.join(' ').trim() || 'none'
      ctx.drawImage(image, -image.width / 2, -image.height / 2)
      if (is('noisy')) {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
        let seed = 7
        const strength = spoil === 'all' ? 40 : 90
        for (let i = 0; i < pixels.data.length; i += 4) {
          seed = (seed * 16807) % 2147483647
          const n = (seed / 2147483647 - 0.5) * strength
          pixels.data[i] += n
          pixels.data[i + 1] += n
          pixels.data[i + 2] += n
        }
        ctx.putImageData(pixels, 0, 0)
      }
      return canvas.toDataURL('image/jpeg', spoil === 'jpeg' ? 0.25 : spoil === 'all' ? 0.45 : quality)
    },
    { source: `data:image/png;base64,${png.toString('base64')}`, spoil, quality },
  )
  await tab.close()
  return Buffer.from(data.split(',')[1], 'base64')
}

export async function textPdf(browser: Browser, doc: Doc): Promise<Buffer> {
  const tab = await browser.newPage({ viewport: { width: doc.width, height: 900 } })
  await tab.setContent(doc.html)
  const pdf = await tab.pdf({ width: `${doc.width}px`, height: '1000px', printBackground: true })
  await tab.close()
  return pdf
}

/** A PDF that is only a picture of the page, as a scanner makes. */
export async function scannedPdf(browser: Browser, doc: Doc, spoil: Spoil = 'clean'): Promise<Buffer> {
  const jpeg = await photo(browser, doc, spoil, 2, 0.7)
  const tab = await browser.newPage()
  await tab.setContent(`<body style="margin:0"><img style="width:100%" src="data:image/jpeg;base64,${jpeg.toString('base64')}">`)
  const pdf = await tab.pdf({ format: 'A4', printBackground: true })
  await tab.close()
  return pdf
}

/** Marks with no print in them, standing in for handwriting that cannot be read. */
export const SCRIBBLE: Doc = {
  id: 'scribble',
  width: 640,
  truth: [],
  html: page(
    'Arial',
    `<svg width="580" height="360" fill="none" stroke="#1a2a6c" stroke-width="2.4">${Array.from({ length: 7 }, (_, row) => {
      let d = `M20 ${40 + row * 45}`
      for (let i = 0; i < 40; i++) d += ` q ${4 + ((i * 7 + row) % 9)} ${((i * 13 + row * 5) % 37) - 18} ${11 + ((i + row) % 5)} ${((i * 5) % 9) - 4}`
      return `<path d="${d}"/>`
    }).join('')}</svg>`,
  ),
}

export const doc = (id: string) => DOCS.find((d) => d.id === id)!

if (process.argv[1]?.endsWith('make.ts')) {
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' })
  const out = (name: string, data: Buffer) => {
    writeFileSync(new URL(name, import.meta.url), data)
    console.log(name, `${Math.round(data.length / 1024)} kB`)
  }
  out('bill.pdf', await textPdf(browser, doc('bill-arial')))
  out('prescription.pdf', await textPdf(browser, doc('rx-times')))
  out('scanned.pdf', await scannedPdf(browser, doc('rx-times')))
  out('bill.jpg', await photo(browser, doc('bill-arial'), 'clean', 2, 0.8))
  out('strip.jpg', await photo(browser, doc('strip-dolo'), 'clean', 2, 0.8))
  out('scribble.jpg', await photo(browser, SCRIBBLE, 'clean', 2, 0.8))
  await browser.close()
}
