import { describe, expect, it } from 'vitest'
import { testIdentifier } from '../identify/testing'
import { isPersonalLine, namesIn } from './clean'
import { fileKind, pixelCount } from './file'
import { rowsFromPieces } from './lines'
import { suggestItems } from './suggest'
import type { Piece, Row } from './types'

const piece = (text: string, x: number, y: number, w = text.length * 7): Piece => ({ text, x, y, w, h: 12 })
/** a printed line `n` lines down, its columns 200 apart */
const at = (n: number, ...cells: string[]): Row => ({
  cells: cells.map((text, i) => ({ text, conf: 90, left: i * 200, right: i * 200 + 100 })),
  box: { x: 0, y: n * 20, w: 100, h: 12 },
  page: 1,
})
const row = (...cells: string[]) => at(0, ...cells)
const nameLine = (r: Row) => namesIn(r)[0]
const texts = (rows: Row[]) => rows.map((r) => r.cells.map((c) => c.text))

describe('lines from positioned pieces', () => {
  it('rebuilds rows by height and columns by gaps, whatever order the pieces come in', () => {
    const rows = rowsFromPieces([
      piece('05/28', 300, 101), piece('Dolo', 40, 100, 28), piece('650', 72, 100.5, 21), piece('1', 10, 100),
      piece('Pan 40', 40, 130),
    ])
    expect(texts(rows)).toEqual([['1', 'Dolo 650', '05/28'], ['Pan 40']])
  })

  it('joins a number drawn in two parts, and splits a row kept in one string', () => {
    expect(texts(rowsFromPieces([piece('Dolo 6', 0, 0, 40), piece('50', 40, 0, 14)]))).toEqual([['Dolo 650']])
    expect(texts(rowsFromPieces([piece('Dolo 650     1-0-1 | 5 days', 0, 0)]))).toEqual([['Dolo 650', '1-0-1', '5 days']])
  })
})

describe('the name on a line', () => {
  const query = (...cells: string[]) => nameLine(row(...cells))?.query

  it('leaves out how to take it, pack sizes and serial numbers', () => {
    expect(query('Tab. Dolo 650 1-0-1 x 5 days')).toBe('Tab. Dolo 650')
    expect(query('Tab. Dolo 650 1 - 0 - 1 after food')).toBe('Tab. Dolo 650')
    expect(query('2.', 'PAN 40 Tab 15s')).toBe('PAN 40 Tab')
    expect(query('3 Ecosprin 75 14’s')).toBe('Ecosprin 75')
    expect(query('1', 'Tab.', 'Telma 40', 'SB1000', '01/28', '10', '41.50')).toBe('Tab. Telma 40')
    expect(query('Dolo-650')).toBe('Dolo-650')
    expect(query('Tab. Storvas 20 at night')).toBe('Tab. Storvas 20')
    expect(query('Paracetamol Tablets IP 650 mg')).toBe('Paracetamol 650 mg')
    expect(query('Pantoprazole Sodium IP eq. to Pantoprazole 40 mg')).toBe('Pantoprazole 40 mg')
  })

  it('drops people, places, papers and pack text', () => {
    for (const line of [
      'Patient Name: Asha Testwala', 'Name - Asha', 'Dr. R. Sample, MBBS', 'Mrs. Sunita Devi', 'Phone: 98765 43210',
      '12 Gandhi Road, Pune 411001', 'GSTIN: 27ABCDE1234F1Z5', 'Total Amount: 1234.00', 'Invoice No 55', 'Date: 01/02/2026',
    ]) {
      expect(isPersonalLine(line), line).toBe(true)
    }
    for (const line of ['Mfg. by: SAMPLE Laboratories Ltd.', 'Store below 30°C.', 'Each film coated tablet contains:', '1-0-1', '10', 'Tab']) {
      expect(query(line), line).toBeUndefined()
    }
  })

})

describe('suggestions', () => {
  const identify = async (text: string) => testIdentifier().identify(text)
  const run = async (lines: string[], ocr = false) => suggestItems(lines.map((l, i) => at(i, l)), identify, { ocr: () => ocr })
  const summary = (list: Awaited<ReturnType<typeof run>>) => list.map((s) => [s.query, s.item.status, s.ticked])

  it('ticks only exact names from a text layer', async () => {
    const lines = ['Tab. Dolo 650 1-0-1', 'Tab. Combiflm 1-0-1', 'Tab. Zzqxv 500 sos']
    expect(summary(await run(lines))).toEqual([
      ['Tab. Dolo 650', 'sure', true], ['Tab. Combiflm', 'confirm', false], ['Tab. Zzqxv 500', 'unknown', false],
    ])
    expect((await run(lines, true)).every((s) => !s.ticked)).toBe(true)
  })

  it('never ticks a name with no number, which may be the start of a longer one', async () => {
    expect((await run(['ENCORATE', 'CHRONO 500 TABLET', 'Tab. Becosules', 'Triphala churna'])).filter((s) => s.ticked)).toEqual([])
  })

  it('never ticks a strength that was misread', async () => {
    for (const s of await run(['Tab. Dolo 65O', 'Tab. Telma 4', 'Tab. Dolo 5', 'Tab. Do1o 650'])) expect(s.ticked, s.query).toBe(false)
  })

  it('offers no names of people, places or headings', async () => {
    expect(await run(['Sunita Devi', 'Rahul Sharma', 'Asha Testwala', 'SAMPLE Medical Stores', 'Thank you, visit again', 'Rx', 'Item Name'])).toEqual([])
  })

  const names = (list: Awaited<ReturnType<typeof run>>) => list.map((s) => s.item.name)
  const table = (rows: string[][]) => suggestItems(rows.map((cells, i) => at(i, ...cells)), identify, { ocr: () => false })

  it('shows a brand with its contents printed below only once', async () => {
    expect(names(await run(['Dolo-650', 'Paracetamol Tablets IP 650 mg'], true))).toEqual(['Dolo 650'])
    expect(names(await run(['ROSUVAS 10MG TABLET', 'Rosuvastatin (10mg)', 'ULTRACET TABLET', 'Acetaminophen (325mg) + Tramadol (37.5mg)']))).toEqual(
      ['Rosuvas 10', 'Ultracet'],
    )
    expect(names(await run(['Combiflam', 'Each film coated tablet contains:', 'Ibuprofen IP ........ 400 mg', 'Paracetamol IP ........ 325 mg']))).toEqual(
      ['Combiflam'],
    )
  })

  it('keeps a generic that is its own line, of another strength, or elsewhere on the page', async () => {
    expect(await run(['Dolo 650', '2. Paracetamol 650 mg'])).toHaveLength(2)
    expect(await run(['Dolo 650', 'Tab Paracetamol 650 mg'])).toHaveLength(2)
    expect(await run(['Dolo 650', 'Paracetamol 500 mg'])).toHaveLength(2)
    expect(await run(['Dolo 650', 'Combiflam', 'Paracetamol 650 mg'])).toHaveLength(3)
  })

  it('does not take the maker or a code for the medicine', async () => {
    const found = await table([
      ['Sr', 'Mfr', 'Particulars', 'Exp'],
      ['1', 'SUN', 'PANTOCID 40 TAB', '08/27'],
      ['2', 'USV', 'GLYCOMET 500 TAB', '11/27'],
    ])
    expect(names(found)).toEqual(['Pantocid', 'Glycomet'])
    expect(names(await table([['CIPLA', 'CIPLOX 500', '03/28'], ['ABBOTT', 'DUPHALAC', '02/27']]))).toEqual(['Ciplox 500', 'Duphalac'])
  })

  it('takes both medicines printed side by side', async () => {
    expect(names(await table([['Tab Wysolone 5', 'Tab HCQS 200']]))).toEqual(['Wysolone 5', 'HCQS 200'])
  })

  it('reads the prescription shorthand and asks where a brand begins with the same letter', async () => {
    const found = await run(['1) T. PAN 40', '2) T. DOLO 650', '3) C. BECOSULES', '4 T PAN 40 1-0-0'])
    expect(found.map((s) => [s.item.name, s.item.status, s.ticked])).toEqual([
      ['PAN 40', 'confirm', false], ['Dolo 650', 'sure', true], ['Becosules', 'sure', false],
    ])
  })

  it('finds nothing on a paper with no sign of medicines', async () => {
    expect(await run(['ELECTRICITY BILL', 'Units consumed 245', 'Energy charges 1,460.50', 'Crystal Tower', 'Pay online and win a gold coin'])).toEqual([])
    expect(await table([['Item', 'Amount'], ['Basmati Rice 5kg', '620'], ['Dettol Soap 75g', '160']])).toEqual([])
  })

  it('never ticks a line when something that may be part of the name was left out', async () => {
    for (const cells of [['Tab Oflox OD 1-0-0'], ['Telma', '80 ml', '10'], ['Telma', '10'], ['Tab Telma 40', '80 mg']]) {
      expect((await table([cells])).filter((s) => s.ticked), cells.join(' | ')).toEqual([])
    }
    expect((await table([['Tab Telma 40', '10']]))[0].ticked).toBe(true)
  })

  it('leaves out what the reader does not itself believe', async () => {
    const weak: Row = { ...row('Tab. Dolo 650'), cells: [{ text: 'Tab. Dolo 650', conf: 30 }] }
    expect(await suggestItems([weak], identify, { ocr: () => true })).toEqual([])
  })
})

describe('maker names', () => {
  const identify = async (text: string) => testIdentifier().identify(text)
  it.each(['CIPLA', 'LUPIN', 'SUN', 'MANKIND', 'MICRO'])('does not offer %s on its own as a medicine', async (maker) => {
    const rows = [at(0, 'Tab Dolo 650'), at(1, maker)]
    const found = await suggestItems(rows, identify, { ocr: () => true })
    expect(found.map((f) => f.query)).toEqual(['Tab Dolo 650'])
  })
})

describe('picked files', () => {
  const bytes = (...parts: (string | number)[]) =>
    new Uint8Array(parts.flatMap((p) => (typeof p === 'number' ? [p] : [...p].map((c) => c.charCodeAt(0)))))

  it('knows them by their first bytes', () => {
    expect(fileKind(bytes('%PDF-1.7'))).toBe('pdf')
    expect(fileKind(bytes(0xff, 0xd8, 0xff))).toBe('image')
    expect(fileKind(bytes(0x89, 'PNG'))).toBe('image')
    expect(fileKind(bytes(0, 0, 0, 24, 'ftypheic'))).toBe('heic')
    expect(fileKind(bytes('PK', 3, 4))).toBe('other')
  })

  it('reads the size of a picture without unpacking it', () => {
    expect(pixelCount(bytes(0x89, 'PNG', 13, 10, 26, 10, 0, 0, 0, 13, 'IHDR', 0, 0, 0x27, 0x10, 0, 0, 0x27, 0x10))).toBe(1e8)
    expect(pixelCount(bytes(0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0x10, 0, 0x20, 0, 3, 0))).toBe(0x1000 * 0x2000)
  })
})
