// The held-out samples. Written before the rules were run on any of them, and not used to change the rules.
// Once the rules are changed because of a result here, this set stops being held out: write a new one.
import type { Doc, Truth } from './make'

const t = (...pairs: [string, string][]): Truth[] => pairs.map(([name, mg]) => ({ name, mg }))
const page = (css: string, body: string) =>
  `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:24px;background:#fff;color:#111;font:15px/1.5 Arial}table{border-collapse:collapse;width:100%;margin:10px 0}td,th{text-align:left;padding:4px 7px}p{margin:4px 0}h3{margin:0}${css}</style>${body}`
const table = (rows: string[][]) => `<table>${rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</table>`
const doc = (id: string, width: number, html: string, truth: Truth[]): Doc => ({ id, width, html, truth })

export const HELD_OUT: Doc[] = [
  doc(
    'gst-invoice',
    900,
    page(
      'body{font:13px Verdana}td,th{border-bottom:1px solid #999}',
      `<h3>TAX INVOICE - SAMPLE PHARMA DISTRIBUTORS</h3><p>GSTIN 00SAMPLE1111S1Z1, 7 Example Lane, Testnagar 500001</p>${table([
        ['Sn', 'HSN', 'Item Description', 'Mfg', 'Qty', 'MRP', 'GST%', 'Value'],
        ['1', '30049099', 'CROCIN 650 TAB', 'GSK', '2', '33.60', '12', '67.20'],
        ['2', '30042019', 'CIFRAN 500 TAB', 'RAN', '1', '48.00', '12', '48.00'],
        ['3', '30049034', 'NEXPRO 40 TAB', 'TOR', '1', '132.00', '12', '132.00'],
        ['4', '30049079', 'CARDACE 5 TAB', 'SAN', '1', '190.00', '12', '190.00'],
        ['5', '30049031', 'LEVOCET TAB', 'HET', '1', '44.00', '12', '44.00'],
        ['6', '30049099', 'DYTOR 10 TAB', 'CIP', '1', '105.00', '12', '105.00'],
        ['7', '30045036', 'LIMCEE CHEWABLE', 'ABB', '2', '25.00', '12', '50.00'],
        ['8', '30049086', 'ELTROXIN 100 TAB', 'GSK', '1', '180.00', '12', '180.00'],
      ])}<p>Taxable value 816.20 CGST 48.97 SGST 48.97</p><p>Goods once sold will not be taken back</p>`,
    ),
    t(['Crocin 650', '650'], ['Cifran 500', '500'], ['Nexpro 40', '40'], ['Cardace 5', '5'], ['Levocet', '5'], ['Dytor 10', '10'], ['Limcee', '500'], ['Eltroxin 100mcg', '0.1']),
  ),
  doc(
    'maker-first-no-heading',
    760,
    page(
      'body{font:14px Tahoma}',
      `<h3>SAMPLE MEDICO</h3><p>Cash Memo No 4471</p>${table([
        ['', '', '', '', ''],
        ['CIPLA', 'CIPLOX 500', 'K221', '03/28', '42.10'],
        ['LUPIN', 'ATORLIP 20', 'M019', '07/27', '186.00'],
        ['ALKEM', 'AZEE 500', 'A771', '09/27', '118.00'],
        ['MICRO', 'AMLOKIND AT', 'P402', '01/28', '36.50'],
        ['INTAS', 'LEVIPIL 500', 'L310', '05/28', '92.00'],
        ['ABBOTT', 'DUPHALAC', 'D118', '02/27', '265.00'],
      ])}<p>Net Amount 739.60</p>`,
    ),
    t(['Ciplox 500', '500'], ['Atorlip 20', '20'], ['Azee 500', '500'], ['Amlokind-AT', '5+50'], ['Levipil 500', '500'], ['Duphalac', '3335']),
  ),
  doc(
    'thermal-58mm',
    300,
    page(
      'body{font:13px/1.35 "Courier New";padding:10px}',
      `<p style="text-align:center">SAMPLE CHEMIST<br>Shop 3, Test Market<br>Ph 0000000000</p><p>Bill:881 02/03/26</p><hr><p>ZINETAC 150 TAB<br>&nbsp;2 x 28.00 &nbsp; 56.00</p><p>AVIL 25 TAB<br>&nbsp;1 x 11.20 &nbsp; 11.20</p><p>ONDEM 4 TAB<br>&nbsp;1 x 52.00 &nbsp; 52.00</p><p>PERINORM TAB<br>&nbsp;1 x 19.00 &nbsp; 19.00</p><p>FORCAN 150 TAB<br>&nbsp;1 x 14.00 &nbsp; 14.00</p><p>BRUFEN 400 TAB<br>&nbsp;1 x 15.00 &nbsp; 15.00</p><p>RABLET 20 TAB<br>&nbsp;1 x 98.00 &nbsp; 98.00</p><hr><p>ITEMS 7 &nbsp; TOTAL 265.20</p><p>GET WELL SOON</p>`,
    ),
    t(['Zinetac 150mg', '150'], ['Avil 25', '25'], ['Ondem 4', '4'], ['Perinorm', '10'], ['Forcan 150', '150'], ['Brufen 400', '400'], ['Rablet 20', '20']),
  ),
  doc(
    'discharge',
    820,
    page(
      'body{font:14px "Times New Roman"}td,th{border:1px solid #666}',
      `<h3>SAMPLE HOSPITAL - DISCHARGE SUMMARY</h3><p>UHID: 000123 &nbsp; Ward 4 &nbsp; Admitted: 01/03/2026</p><p>Final diagnosis: Type 2 diabetes, hypertension. History of fever and cough for five days.</p><p>Advice on discharge</p>${table([
        ['S.No', 'Drug', 'Dose', 'Frequency', 'Duration'],
        ['1', 'Tab. Janumet 50/500', '1 tab', 'BD', '30 days'],
        ['2', 'Tab. Zoryl 2', '1 tab', 'OD', '30 days'],
        ['3', 'Tab. Envas 5', '1 tab', 'OD', '30 days'],
        ['4', 'Tab. Ecosprin AV 75', '1 cap', 'HS', '30 days'],
        ['5', 'Tab. Pan D', '1 tab', 'before breakfast', '10 days'],
        ['6', 'Tab. Mucinac 600', '1 tab', 'BD', '5 days'],
      ])}<p>Follow up in OPD after one week with sugar reports.</p><p>Consultant: Dr. Sample Rao</p>`,
    ),
    t(['Janumet 50mg/500mg', '50+500'], ['Zoryl 2', '2'], ['Envas 5', '5'], ['Ecosprin-AV 75', '10+75'], ['Pan-D', '40+30'], ['Mucinac 600', '600']),
  ),
  doc(
    'tc-prescription',
    700,
    page(
      'body{font:17px/2.1 Calibri}',
      `<b>Dr. K. Sample, BHMS</b><p>Pt: Mr. Test Kumar, 60 yrs</p><p>Rx</p>T. Nexito 10 --- 0-0-1<br>T. Sizodon 2 --- 0-0-1<br>T. Urimax 0.4 --- HS<br>T. Zyloric 100 --- 1-0-0<br>C. Pregabid 75 --- 0-0-1<br>T. Folvite 5 --- once a week<br>T. Lasix 40 --- morning<p>Cut down salt. Come after 1 month.</p>`,
    ),
    t(['Nexito 10', '10'], ['Sizodon 2', '2'], ['Urimax 0.4', '0.4'], ['Zyloric', '100'], ['Pregabid 75', '75'], ['Folvite 5mg', '5'], ['Lasix', '40']),
  ),
  doc(
    'two-columns',
    900,
    page(
      'body{font:15px Georgia}td{padding:8px 40px 8px 0}',
      `<h3>SAMPLE POLYCLINIC</h3><p>Current medicines</p><table><tr><td>Tab Wysolone 5</td><td>Tab HCQS 200</td></tr><tr><td>Tab Folitrax 7.5</td><td>Tab Defcort 6</td></tr><tr><td>Cap Gabantin 100</td><td>Tab Febutaz 40</td></tr><tr><td>Tab Aldactone 25</td><td>Tab Telmikind 40</td></tr></table><p>Continue all until next visit.</p>`,
    ),
    t(['Wysolone 5', '5'], ['HCQS 200', '200'], ['Folitrax 7.5', '7.5'], ['Defcort 6', '6'], ['Gabantin 100', '100'], ['Febutaz 40', '40'], ['Aldactone', '25'], ['Telmikind 40', '40']),
  ),
  doc(
    'pack-first-capitals',
    820,
    page(
      'body{font:13px "Courier New"}',
      `<h3>NEW SAMPLE MEDICAL HALL</h3><p>D.L.NO. 20B-000 21B-000</p>${table([
        ['QTY', 'PACK', 'MFG', 'PRODUCT', 'BATCH', 'EXPIRY', 'RATE', 'AMOUNT'],
        ['1', "10'S", 'MAN', 'MOXIKIND CV 625', 'MX1', '06/27', '201.00', '201.00'],
        ['2', "10'S", 'CAD', 'ZENFLOX 200', 'ZF9', '08/27', '90.00', '180.00'],
        ['1', "6'S", 'ARI', 'MONOCEF O 200', 'MC2', '11/27', '105.00', '105.00'],
        ['1', "10'S", 'MAN', 'CEFAKIND 500', 'CF5', '04/28', '320.00', '320.00'],
        ['3', "15'S", 'MIC', 'DISPRIN', 'DS1', '12/27', '12.00', '36.00'],
        ['1', "10'S", 'SUN', 'ROZAVEL 10', 'RZ7', '10/27', '140.00', '140.00'],
      ])}`,
    ),
    t(['Moxikind-CV 625', '500+125'], ['Zenflox 200', '200'], ['Monocef-O 200', '200'], ['Cefakind 500', '500'], ['Disprin Regular', '325'], ['Rozavel 10', '10']),
  ),
  doc(
    'hindi-around',
    720,
    page(
      'body{font:17px/2 "Nirmala UI",Arial}',
      `<h3>नमूना क्लिनिक</h3><p>मरीज़ का नाम: परीक्षण कुमार</p><p>दवाइयाँ</p><p>Tab. Calpol 500 — बुखार होने पर</p><p>Tab. Atarax 25 — रात को सोते समय</p><p>Cap. Omeprazole 20 — खाली पेट</p><p>Tab. Metformin 500 — खाने के बाद</p><p>Tab. Veltam 0.4 — रात को</p><p>Tab. Manforce 50 — ज़रूरत पर</p><p>पानी ज़्यादा पिएँ।</p>`,
    ),
    t(['Calpol 500mg', '500'], ['Atarax 25mg', '25'], ['Omeprazole', '20'], ['Metformin', '500'], ['Veltam 0.4', '0.4'], ['Manforce 50mg', '50']),
  ),
  doc(
    'contents-below',
    700,
    page(
      'body{font:15px Verdana}small{display:block;color:#333}p{margin:10px 0}',
      `<h3>Sample Health App - your prescription</h3><p><b>AZEE 500 TABLET</b><small>Azithromycin (500mg)</small></p><p><b>SOMPRAZ 40 TABLET</b><small>Esomeprazole (40mg)</small></p><p><b>LOSAR H TABLET</b><small>Losartan (50mg) + Hydrochlorothiazide (12.5mg)</small></p><p><b>NEUROBION FORTE TABLET</b><small>Vitamin B complex</small></p>`,
    ),
    t(['Azee 500', '500'], ['Sompraz 40', '40'], ['Losar-H', '50+12.5'], ['Neurobion Forte', '10+10+3+0.015+45+50']),
  ),
  doc(
    'wrapped-names',
    620,
    page(
      'body{font:15px Arial}td,th{border:1px solid #888;vertical-align:top}td:nth-child(2){width:150px}',
      `<h3>SAMPLE DRUG HOUSE</h3>${table([
        ['No', 'Product', 'Batch', 'Exp', 'Amount'],
        ['1', 'ENCORATE CHRONO 500 TABLET', 'EN4', '02/28', '98.00'],
        ['2', 'MINIPRESS XL 5 TABLET', 'MP1', '05/28', '240.00'],
        ['3', 'DEPLATT A 75 TABLET', 'DA7', '07/27', '55.00'],
        ['4', 'NEOMERCAZOLE 5 TABLET', 'NM2', '09/27', '160.00'],
        ['5', 'GALVUS MET 50/500 TABLET', 'GM8', '03/28', '330.00'],
      ])}`,
    ),
    t(['Encorate Chrono 500', '333'], ['Minipress XL 5mg', '5'], ['Deplatt A 75', '75+75'], ['Neo-Mercazole 5', '5'], ['Galvus Met 50mg/500mg', '500+50']),
  ),
  doc(
    'ayurveda-bill',
    760,
    page(
      'body{font:14px "Trebuchet MS"}',
      `<h3>SAMPLE AYURVEDA BHANDAR</h3>${table([
        ['Company', 'Item', 'Size', 'Qty', 'Rs'],
        ['Dabur', 'Chyawanprash', '500 g', '1', '210'],
        ['Baidyanath', 'Arjunarishta', '450 ml', '1', '165'],
        ['Himalaya', 'Septilin', '60 tab', '1', '190'],
        ['Himalaya', 'Cystone', '60 tab', '1', '175'],
        ['Baidyanath', 'Avipattikar churna', '60 g', '1', '80'],
      ])}<p>Total 820</p>`,
    ),
    t(['Chyawanprash', ''], ['Arjunarishta (Parthadyarishta)', ''], ['Himalaya Septilin Tablet', ''], ['Himalaya Cystone Tablet', ''], ['Avipattikar churna', '']),
  ),
  doc(
    'tc-no-dot',
    700,
    page(
      'body{font:16px/2 Arial}',
      `<p><b>SAMPLE NURSING HOME</b></p><p>Treatment</p>1 T Aciloc 150 1-0-1<br>2 T Zapiz 0.5 0-0-1<br>3 T Etizola 0.5 SOS<br>4 C Amoxicillin 500 1-1-1 x 5 days<br>5 T Ibuprofen 400 1-0-1 after food<br>6 T Omnacortil 10 1-0-0<p>BP 130/80. Review SOS.</p>`,
    ),
    t(['Aciloc 150', '150'], ['Zapiz 0.5', '0.5'], ['Etizola 0.5', '0.5'], ['Amoxicillin', '500'], ['Ibuprofen', '400'], ['Omnacortil 10', '10']),
  ),
  doc(
    'grocery',
    620,
    page(
      'body{font:14px Arial;line-height:1.8}',
      `<h3>SAMPLE SUPER MART</h3>${table([
        ['Item', 'Qty', 'Amount'],
        ['Basmati Rice 5kg', '1', '620'],
        ['Sunflower Oil 1L', '2', '290'],
        ['Toor Dal 1kg', '1', '165'],
        ['Good Day Biscuit 200g', '3', '120'],
        ['Dettol Soap 75g', '4', '160'],
        ['Colgate 200g', '1', '130'],
        ['Surf Excel 1kg', '1', '240'],
        ['Amul Butter 500g', '1', '285'],
      ])}<p>You saved 110</p>`,
    ),
    [],
  ),
  doc(
    'letter',
    700,
    page(
      'body{font:15px Georgia;line-height:1.8}',
      `<p>Green Park Residency, Silver Oak Block</p><p>Notice to all residents</p><p>The lift will be closed on Monday for repair work. Water supply will stop from 10 to 12. Please store water in advance. The annual meeting is on Sunday at 5 pm in the Unity Hall. Maintenance of 2500 per flat is due.</p><p>Secretary</p><p>Sunrise Society</p><p>Diamond Plaza</p><p>Ashoka Heights</p>`,
    ),
    [],
  ),
]
