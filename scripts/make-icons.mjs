// The PNG icons, drawn from public/icon.svg by the installed Edge: node scripts/make-icons.mjs
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/icon.svg', 'utf8')
// cut to any shape by the device: the colour reaches the edges and the mark stays inside the middle 80%
const fullBleed = svg.replace(' rx="112"', '')
const maskable = fullBleed.replace('scale(4.6)', 'scale(4)')

const icons = [
  ['icon-192.png', 192, svg],
  ['icon-512.png', 512, svg],
  ['icon-maskable-512.png', 512, maskable],
  ['apple-touch-icon.png', 180, fullBleed],
]

const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage()
for (const [name, size, source] of icons) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body { margin: 0 } svg { display: block; width: ${size}px; height: ${size}px }</style>${source}`)
  await page.screenshot({ path: `public/${name}`, omitBackground: true })
}
await browser.close()
