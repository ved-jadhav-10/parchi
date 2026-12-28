// Two real builds: the second has one changed data file, as a new release would.
import { cpSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, resolve } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { build } from 'vite'

test.use({ serviceWorkers: 'allow' })
test.describe.configure({ mode: 'serial' })

const work = resolve(`test-results/update-builds-${process.env.TEST_PARALLEL_INDEX ?? 0}`)
const releases = { old: join(work, 'old'), new: join(work, 'new') }
let serving = releases.old
let server: Server
let url = ''

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
}

test.beforeAll(async () => {
  test.setTimeout(120_000)
  rmSync(work, { recursive: true, force: true })
  const changed = join(work, 'public')
  cpSync('public', changed, { recursive: true })
  const file = join(changed, 'data/ingredients.json')
  const data = JSON.parse(readFileSync(file, 'utf8'))
  data.ingredients.paracetamol.name = 'Paracetamol (new release)'
  writeFileSync(file, JSON.stringify(data))
  await build({ logLevel: 'error', build: { outDir: releases.old } })
  await build({ logLevel: 'error', publicDir: changed, build: { outDir: releases.new } })

  // the headers vercel.json sets for everything that is not named by its content
  server = createServer((request, response) => {
    let path = new URL(request.url!, 'http://x').pathname
    if (path.endsWith('/')) path += 'index.html'
    const name = join(serving, path)
    if (!statSync(name, { throwIfNoEntry: false })?.isFile()) return void response.writeHead(404).end()
    response.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'application/octet-stream', 'cache-control': 'max-age=0, must-revalidate' })
    response.end(readFileSync(name))
  })
  await new Promise<void>((done) => server.listen(0, done))
  url = `http://localhost:${(server.address() as AddressInfo).port}/`
})
test.afterAll(() => {
  server?.closeAllConnections()
  server?.close()
})

const items = (page: Page) => page.getByTestId('item')
async function add(page: Page, text: string) {
  await page.getByRole('combobox').fill(text)
  await page.getByRole('combobox').press('Enter')
}
async function installed(page: Page) {
  serving = releases.old
  await page.goto(`${url}#list`)
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30_000 })
}
const lookForUpdate = (page: Page) => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update())

test('an open page keeps its own data, says a new version is ready, and reloads with the list only when asked', async ({ page, context }) => {
  test.setTimeout(90_000)
  await installed(page)
  await add(page, 'Dolo 650')
  await expect(items(page)).toContainText('Paracetamol 650 mg')

  serving = releases.new
  await lookForUpdate(page)
  await expect(page.getByText('A new version is ready.')).toBeVisible({ timeout: 30_000 })
  // nothing has changed under the person
  await add(page, 'Combiflam')
  await expect(items(page)).toHaveCount(2)
  await expect(page.locator('body')).not.toContainText('(new release)')

  // another tab, opened before the reload, is the new version at once
  const second = await context.newPage()
  await second.goto(`${url}#list`)
  await add(second, 'Dolo 650')
  await expect(items(second)).toContainText('Paracetamol (new release) 650 mg')
  await expect(second.getByText('A new version is ready.')).toHaveCount(0)
  await second.close()

  await page.getByRole('button', { name: 'Reload', exact: true }).click()
  await expect(items(page)).toHaveCount(2)
  await expect(items(page).first()).toContainText('Paracetamol (new release) 650 mg')
  await expect(page.getByText('A new version is ready.')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: /Keep/ })).not.toBeChecked()
  expect(await page.evaluate(() => [sessionStorage.length, localStorage.getItem('parchi.list')])).toEqual([0, null])
})

test('the next visit uses the new version, and then works without a connection', async ({ page, context }) => {
  test.setTimeout(90_000)
  await installed(page)
  await page.close()

  serving = releases.new
  const next = await context.newPage()
  await next.goto(`${url}#list`)
  await add(next, 'Dolo 650')
  await expect(items(next)).toContainText('Paracetamol (new release) 650 mg')
  await expect(next.getByText('A new version is ready.')).toHaveCount(0)

  // once the new worker has its files, the next visit is the new one with no network too
  await next.waitForFunction(
    async () => {
      // the worker in charge has to say that this page is made of its files; the page may hear of its state late
      const { active } = (await navigator.serviceWorker.getRegistration())!
      const channel = new MessageChannel()
      const urls = [...document.querySelectorAll<HTMLScriptElement>('script[src]')].map((script) => script.src)
      return new Promise<boolean>((done) => {
        channel.port1.onmessage = ({ data }) => done(data === true)
        active!.postMessage({ type: 'has', urls }, [channel.port2])
      })
    },
    null,
    { timeout: 30_000 },
  )
  await next.close()
  const offline = await context.newPage()
  await context.setOffline(true)
  await offline.goto(`${url}#list`)
  await add(offline, 'Dolo 650')
  await expect(items(offline)).toContainText('Paracetamol (new release) 650 mg')
})

test('data from another release is refused, never shown', async ({ browser }) => {
  serving = releases.old
  const context = await browser.newContext({ serviceWorkers: 'block' })
  await context.route('**/data/side_effects.json*', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: `${await response.text()} ` })
  })
  const page = await context.newPage()
  await page.goto(`${url}#list`)
  await add(page, 'Dolo 650')
  await expect(items(page)).toContainText('Side effect information could not be loaded.')
  await expect(page.getByText('A new version is ready.')).toBeVisible()
  await context.close()
})

test('a build with the worker switched off removes it', async ({ page }) => {
  await installed(page)
  writeFileSync(join(releases.new, 'sw.js'), readFileSync('src/sw/off.js'))
  serving = releases.new
  await lookForUpdate(page)
  await page.waitForFunction(async () => !(await navigator.serviceWorker.getRegistration()) && !(await caches.keys()).length, null, { timeout: 30_000 })
})
