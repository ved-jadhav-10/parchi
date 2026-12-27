/// <reference types="vitest/config" />
import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { offline } from './scripts/offline-plugin.ts'

/**
 * The files the scan feature's two readers fetch at run time, copied from node_modules to /vendor so that nothing comes
 * from a CDN. Folders are listed whole; the readers choose what they need.
 */
function scanFiles(): Plugin {
  const packages = 'node_modules'
  const inFolder = (folder: string, to: string) =>
    readdirSync(join(packages, folder))
      // licence files go with what they cover; quickjs only runs scripts inside PDFs, which nothing here does
      .filter((name) => !name.includes('quickjs') && !name.includes('QUICKJS'))
      .map((name) => [`vendor/${to}/${name}`, join(packages, folder, name)] as const)
  const files = new Map<string, string>([
    ['vendor/tesseract/worker.min.js', join(packages, 'tesseract.js/dist/worker.min.js')],
    ['vendor/tesseract/worker.min.js.LICENSE.txt', join(packages, 'tesseract.js/dist/worker.min.js.LICENSE.txt')],
    ['vendor/tesseract/LICENSE.txt', join(packages, 'tesseract.js-core/LICENSE')],
    // one of these three is used, by what the processor can do
    ...['lstm', 'simd-lstm', 'relaxedsimd-lstm'].map(
      (v) => [`vendor/tesseract/tesseract-core-${v}.wasm.js`, join(packages, `tesseract.js-core/tesseract-core-${v}.wasm.js`)] as const,
    ),
    ['vendor/tesseract/eng.traineddata.gz', join(packages, '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')],
    ...inFolder('pdfjs-dist/wasm', 'pdfjs/wasm'),
    ...inFolder('pdfjs-dist/cmaps', 'pdfjs/cmaps'),
    ...inFolder('pdfjs-dist/standard_fonts', 'pdfjs/standard_fonts'),
  ])
  const types: Record<string, string> = { '.js': 'text/javascript', '.wasm': 'application/wasm' }
  return {
    name: 'scan-files',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = files.get((request.url ?? '').split('?')[0].slice(1))
        if (!path || !statSync(path, { throwIfNoEntry: false })) return next()
        response.setHeader('Content-Type', types[extname(path)] ?? 'application/octet-stream')
        createReadStream(path).pipe(response)
      })
    },
    generateBundle() {
      for (const [fileName, path] of files) this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
    },
  }
}

export default defineConfig({
  plugins: [react(), scanFiles(), offline()],
  worker: { format: 'es' },
  // Several suites index the 32k brands; in parallel they can pass the 5 s default on a busy machine.
  test: { include: ['src/**/*.test.{ts,tsx}'], testTimeout: 20000, hookTimeout: 20000 },
})
