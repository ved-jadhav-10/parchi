// Contact sheet of 24 frames decoded from a finished film, to check by eye: node scripts/sheet.mjs film.mp4 out.jpg
// Also prints its length, size in pixels and whether it has sound.
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const [file, out] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage({ viewport: { width: 1932, height: 400 } })
await page.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(4,480px);gap:4px;background:#000"></body>')
const info = await page.evaluate(async (data) => {
  const v = document.createElement('video')
  v.muted = true
  v.src = `data:video/mp4;base64,${data}`
  await new Promise((ok, no) => ((v.onloadeddata = ok), (v.onerror = () => no(new Error('cannot decode')))))
  for (let i = 0; i < 24; i++) {
    v.currentTime = 0.3 + (i * (v.duration - 0.6)) / 23
    await new Promise((ok) => (v.onseeked = ok))
    const c = document.createElement('canvas')
    c.width = 480
    c.height = 270
    const ctx = c.getContext('2d')
    ctx.drawImage(v, 0, 0, 480, 270)
    ctx.fillStyle = '#c0c'
    ctx.font = '700 14px monospace'
    ctx.fillText(`${v.currentTime.toFixed(1)}s`, 6, 16)
    document.body.append(c)
  }
  return { seconds: v.duration, width: v.videoWidth, height: v.videoHeight }
}, fs.readFileSync(file).toString('base64'))
await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 80 })
await browser.close()
const head = fs.readFileSync(file)
console.log({ ...info, bytes: head.length, audioTrack: head.includes('soun'), moovBeforeData: head.indexOf('moov') < head.indexOf('mdat') })
