// Renders single frames of both films for review: node scripts/stills.mjs 45 120 200
import { bundle } from '@remotion/bundler'
import { renderStill, selectComposition, openBrowser } from '@remotion/renderer'

const frames = process.argv.slice(2).map(Number)
const serveUrl = await bundle({ entryPoint: 'src/index.ts' })
const browser = await openBrowser('chrome')
for (const lang of ['en', 'hi']) {
  const inputProps = { lang }
  const composition = await selectComposition({ serveUrl, id: 'Film', inputProps, puppeteerInstance: browser })
  for (const frame of frames) {
    await renderStill({ serveUrl, composition, inputProps, frame, output: `out/qa/${lang}-${frame}.jpg`, imageFormat: 'jpeg', jpegQuality: 80, puppeteerInstance: browser })
  }
}
await browser.close({ silent: true })
