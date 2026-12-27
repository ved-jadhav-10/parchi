import { describe, it, expect } from 'vitest'
import { parseList, splitBrandAndSig, splitLines } from './segment'

describe('splitBrandAndSig', () => {
  it.each([
    ['Dolo 650 1-1-1 x5d', 'Dolo 650', '1-1-1 x5d'],
    ['Crocin cold n flu max TDS', 'Crocin cold n flu max', 'TDS'],
    ['Pan D OD', 'Pan D', 'OD'],
    ['Brufan 400 SOS', 'Brufan 400', 'SOS'],
    ['Tab Dolo 650 1 tab TDS', 'Tab Dolo 650', '1 tab TDS'],
    ['Montair LC ½-0-½ x 10 days', 'Montair LC', '½-0-½ x 10 days'],
    ['Pantocid 40 subah khali pet', 'Pantocid 40', 'subah khali pet'],
    ['Augmentin 625 Duo', 'Augmentin 625 Duo', ''],
    // liquid dose volumes start the dosing part; pack sizes and concentrations stay in the name
    ['Syp Ascoril LS 5ml TDS', 'Syp Ascoril LS', '5ml TDS'],
    ['Ascoril LS 10 ml BD', 'Ascoril LS', '10 ml BD'],
    ['Ascoril LS Syrup 100ml TDS', 'Ascoril LS Syrup 100ml', 'TDS'],
    ['Calpol 120mg/5ml syp 1 tsp TDS', 'Calpol 120mg/5ml syp', '1 tsp TDS'],
    ['Calpol drops 15ml 0.6 ml TDS', 'Calpol drops 15ml', '0.6 ml TDS'], // 15 mL is the pack, 0.6 mL the dose
  ])('%s', (line, brand, sig) => {
    expect(splitBrandAndSig(line)).toEqual({ brand, sig })
  })
})

describe('tablet and capsule shorthand', () => {
  it('reads "T" as a form word on a numbered or dosed line, and leaves it alone otherwise', () => {
    expect(parseList('1) T. PAN 40 1-0-0\n2 T Dolo 650\nT Pan 40 SOS\nT Pan 40')).toEqual(['T. PAN 40', 'T. Dolo 650', 'T. Pan 40', 'T Pan 40'])
    expect(parseList('3. C Becosules 0-1-0')).toEqual(['C. Becosules'])
  })

  it('leaves no "at" behind when the line is cut at the time of day', () => {
    expect(parseList('Tab. Storvas 20 at night')).toEqual(['Tab. Storvas 20'])
  })
})

describe('splitLines', () => {
  it('splits on semicolons, newlines and list numbering', () => {
    expect(splitLines('1. Dolo 650 TDS\n2) Pan D OD; Omez 20 OD\n\n')).toEqual(['Dolo 650 TDS', 'Pan D OD', 'Omez 20 OD'])
  })

  it('starts a new line when the piece after a comma opens like a medicine', () => {
    expect(splitLines('tab dolo 650 1-1-1 x 5 days, crocin advance sos, combiflam bd')).toEqual([
      'tab dolo 650 1-1-1 x 5 days',
      'crocin advance sos',
      'combiflam bd',
    ])
  })

  it.each(['Pan 40 OD, before food', 'Dolo 650 1-0-1, x5d', 'Thyronorm 50mcg OD, empty stomach', 'Calpol 500, 1 tab SOS, if fever'])(
    'keeps dosing after a comma on the same line: %s',
    (line) => expect(splitLines(line)).toEqual([line]),
  )
})

describe('parseList', () => {
  it('returns one name per item without dosing words', () => {
    expect(parseList('1. Tab Dolo 650 1-1-1 x 5 days, crocin advance sos\n- Pan 40, before food; डोलो 650')).toEqual([
      'Tab Dolo 650', 'crocin advance', 'Pan 40', 'डोलो 650',
    ])
  })

  it('drops Hindi dosing words and splits on the danda', () => {
    expect(parseList('डोलो 650 सुबह शाम। पैन डी खाने के पहले\nसुबह क्रोसिन 1 गोली दिन में दो बार॥ मेटफॉर्मिन 500 रोज़ रात को')).toEqual([
      'डोलो 650', 'पैन डी', 'क्रोसिन', 'मेटफॉर्मिन 500',
    ])
    expect(parseList('डोलो 650 एक गोली')).toEqual(['डोलो 650'])
  })

  it('returns nothing for blank text', () => {
    expect(parseList('  \n ; , ')).toEqual([])
  })
})

describe('dose patterns as a camera misreads them', () => {
  it.each([
    ['T.MONTAIR LC o0-0-1x7d', 'T.MONTAIR LC'],
    ['Dolo 650 1-O-1', 'Dolo 650'],
    ['Pan 40 l-0-1 x 5d', 'Pan 40'],
    ['SYP. ASCORIL LS s5ml TDS', 'SYP. ASCORIL LS'],
    ['Syp Ascoril LS 5m] TDS', 'Syp Ascoril LS'],
    ['Syp Ascoril LS 5 m]', 'Syp Ascoril LS'],
  ])('%s', (line, name) => {
    expect(parseList(line)).toEqual([name])
  })
})

describe('Hindi after an English name', () => {
  it.each([
    ['Tab Crocin 650 - बुखार होने पर', 'Tab Crocin 650'],
    ['Dolo 650 के साथ', 'Dolo 650'],
    ['Pantocid 40 (गैस के लिए)', 'Pantocid 40'],
    ['Crocin बुखार के लिए', 'Crocin'],
    ['Telma 40 बीपी', 'Telma 40'],
  ])('%s', (line, name) => {
    expect(parseList(line)).toEqual([name])
  })

  it.each(['डोलो 650', 'पैन डी', 'क्रोसिन एडवांस', 'Pan डी', 'Crocin एडवांस', 'Tab क्रोसिन 650', 'Calpol 500 एमजी'])('keeps the whole of %s', (name) => {
    expect(parseList(name)).toEqual([name])
  })
})
