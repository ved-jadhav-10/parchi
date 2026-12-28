// Renders both films, silent, and their posters into ../public/film. One film at a time.
import { bundle } from '@remotion/bundler'
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer'

const OUT = '../public/film'
const POSTER_FRAME = 74
const serveUrl = await bundle({ entryPoint: 'src/index.ts' })
const browser = await openBrowser('chrome')
for (const lang of process.argv.length > 2 ? process.argv.slice(2) : ['en', 'hi']) {
  const inputProps = { lang }
  const composition = await selectComposition({ serveUrl, id: 'Film', inputProps, puppeteerInstance: browser })
  await renderStill({ serveUrl, composition, inputProps, frame: POSTER_FRAME, output: `${OUT}/poster-${lang}.jpg`, imageFormat: 'jpeg', jpegQuality: 62, puppeteerInstance: browser })
  await renderMedia({
    serveUrl,
    composition,
    inputProps,
    codec: 'h264',
    crf: 30,
    pixelFormat: 'yuv420p',
    colorSpace: 'bt709',
    imageFormat: 'jpeg',
    jpegQuality: 95,
    x264Preset: 'veryslow',
    muted: true,
    concurrency: 3,
    outputLocation: `${OUT}/parchi-${lang}.mp4`,
    puppeteerInstance: browser,
  })
  console.log('rendered', lang)
}
await browser.close({ silent: true })
