// Writes dist/sw.js from the finished build, and names each data file by its content.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

const hash = (content: Buffer | string) => createHash('sha256').update(content).digest('hex').slice(0, 16)

/** Needed on a first visit, so all but free to keep; with data saver on, nothing more is fetched. */
const CORE_DATA = ['brands.json', 'ayurveda.json', 'ingredients.json', 'compounds.json']
const CORE_ASSET = /^assets\/(index-|identify\.worker-|plus-jakarta-sans-latin-wght)/
/** Fetched when a scan is first made; see sw.js. */
const SCAN_ASSET = /^assets\/pdf[.-]/
/** Font files no supported browser or character here asks for. */
const UNUSED = /\.woff$|-(latin-ext|vietnamese|cyrillic|cyrillic-ext)-.*\.woff2$/
/** Sent as they are; everything else is compressed on the way. */
const PACKED = /\.(png|woff2)$/

type Entry = [url: string, sha: string | null]

export function offline(): Plugin {
  let hashes: Record<string, string> = {}
  let films: Record<string, string> = {}
  let outDir = 'dist'
  let building = false
  return {
    name: 'offline',
    config(user, { command }) {
      if (command !== 'build') return
      const named = (folder: string) => {
        const path = join(user.publicDir || 'public', folder)
        return Object.fromEntries(readdirSync(path).map((f) => [f, hash(readFileSync(join(path, f)))]))
      }
      hashes = named('data')
      films = named('film')
      return { define: { __DATA_HASHES__: JSON.stringify(hashes), __FILM_HASHES__: JSON.stringify(films) } }
    },
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
      building = config.command === 'build'
    },
    // the preload has to ask for the same address as the loader does, and the shared picture is cached for good
    transformIndexHtml: (html) =>
      building
        ? html.replace('/data/brands.json', `/data/brands.json?v=${hashes['brands.json']}`).replace('/film/poster-en.jpg', `/film/poster-en.jpg?v=${films['poster-en.jpg']}`)
        : html,
    closeBundle() {
      if (!building) return
      if (process.env.PARCHI_SW === 'off') return writeFileSync(join(outDir, 'sw.js'), readFileSync('src/sw/off.js'))
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(outDir, join(f.parentPath, f.name)).replaceAll('\\', '/'))
        .sort()
      const read = (f: string) => readFileSync(join(outDir, f))
      const core: Entry[] = []
      const extra: Entry[] = []
      const scan: Entry[] = []
      const vendor: Record<string, string[]> = {}
      for (const f of files) {
        // some servers send a .gz file as content coding, and the browser then hands over what was inside it
        if (f.startsWith('vendor/')) vendor[f.slice('vendor/'.length)] = [read(f), ...(f.endsWith('.gz') ? [gunzipSync(read(f))] : [])].map(hash)
        else if (f.startsWith('data/')) {
          const name = f.slice('data/'.length)
          ;(CORE_DATA.includes(name) ? core : extra).push([`${f}?v=${hashes[name]}`, hashes[name]])
        } else if (f.startsWith('assets/')) {
          if (!UNUSED.test(f)) (SCAN_ASSET.test(f) ? scan : CORE_ASSET.test(f) ? core : extra).push([f, null])
        } else if (['index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png'].includes(f)) core.push([f, hash(read(f))])
      }
      const worker = readFileSync('src/sw/sw.js', 'utf8')
      const lists = { vendorVersion: hash(JSON.stringify(vendor)), core, extra, scan, vendor }
      const build = { version: hash(JSON.stringify(lists) + worker), ...lists }
      writeFileSync(join(outDir, 'sw.js'), `const BUILD = ${JSON.stringify(build)}\n${worker}`)

      const size = (list: Entry[]) => {
        const bytes = list.reduce((sum, [url]) => {
          const name = url.split('?')[0]
          return sum + (PACKED.test(name) ? read(name) : gzipSync(read(name))).length
        }, 0)
        return `${list.length} files, ${Math.round(bytes / 1024)} kB compressed`
      }
      console.log(`offline: core ${size(core)}; then ${size(extra)}; on first scan also ${size(scan)}`)
    },
  }
}
