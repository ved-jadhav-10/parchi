import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
const HOME = 'Know what is in the medicines you take.'
const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const video = (page: Page) => page.locator('.home-film video')
const playButton = (page: Page) => page.getByRole('button', { name: 'Play the film' })
const pauseButton = (page: Page) => page.getByRole('button', { name: 'Pause' })
const paused = (page: Page) => video(page).evaluate((v: HTMLVideoElement) => v.paused)

/** Every request for a film or a poster. */
function filmRequests(page: Page) {
  const seen: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/film/')) seen.push(new URL(r.url()).pathname)
  })
  return seen
}

async function started(page: Page) {
  await expect(pauseButton(page)).toBeVisible()
  await expect(page.locator('.home-film')).toHaveAttribute('data-shown', 'true')
}

test('starts by itself, muted, and can be paused and played', async ({ page }) => {
  const requests = filmRequests(page)
  await page.goto('/')
  await expect(h1(page)).toHaveText(HOME)
  await expect(playButton(page)).toBeVisible()
  // nothing is fetched until it is about to play, and no poster where the hero is side by side
  expect(requests).toEqual([])
  await started(page)
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)
  expect(requests.every((path) => path === '/film/parchi-en.mp4')).toBe(true)
  await expect(h1(page)).toHaveText(HOME)

  await pauseButton(page).click()
  await expect(playButton(page)).toBeVisible()
  await expect(page.locator('.home-film')).toHaveAttribute('data-shown', 'true')
  expect(await paused(page)).toBe(true)
  await playButton(page).click()
  await expect(pauseButton(page)).toBeVisible()
})

test('plays once, gives the hero back, and replays from the start', async ({ page }) => {
  await page.goto('/')
  await started(page)
  await video(page).evaluate((v: HTMLVideoElement) => (v.currentTime = v.duration - 0.3))
  await expect(page.locator('.home-film')).toHaveAttribute('data-shown', 'false')
  await expect(page.locator('.home-film')).toHaveCSS('opacity', '0')
  await expect(h1(page)).toHaveText(HOME)
  await playButton(page).click()
  await started(page)
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(5)
})

test('pauses when scrolled away or the tab is hidden, and goes on when it is back', async ({ page }) => {
  await page.goto('/')
  await started(page)
  const tab = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  await tab(true)
  await expect.poll(() => paused(page)).toBe(true)
  await tab(false)
  await expect.poll(() => paused(page)).toBe(false)
  await page.locator('.home-footer').scrollIntoViewIfNeeded()
  await expect.poll(() => paused(page)).toBe(true)
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(() => paused(page)).toBe(false)
})

test('leaving for the list pauses it', async ({ page }) => {
  await page.goto('/')
  await started(page)
  const film = (await video(page).elementHandle())!
  await page.getByRole('link', { name: 'Check what you take' }).first().click()
  await expect(h1(page)).toHaveText('What do you take?')
  await expect.poll(() => film.evaluate((v) => (v as HTMLVideoElement).paused)).toBe(true)
})

for (const [why, prepare] of [
  ['less motion is asked for', (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['data is being saved', (page: Page) => page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))],
  ['the connection is slow', (page: Page) => page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { effectiveType: '3g' } }))],
] as const) {
  test(`when ${why}, only the button starts it`, async ({ page }) => {
    const requests = filmRequests(page)
    await prepare(page)
    await page.goto('/')
    await page.waitForTimeout(5500)
    expect(requests).toEqual([])
    expect(await paused(page)).toBe(true)
    await playButton(page).click()
    await started(page)
  })
}

test('each language has its own film, and switching while playing changes over', async ({ page }) => {
  const requests = filmRequests(page)
  await page.goto('/')
  await started(page)
  await page.getByRole('button', { name: 'हिन्दी' }).click()
  await expect(page.getByRole('button', { name: 'रोकें' })).toBeVisible()
  await expect(video(page)).toHaveAttribute('src', /parchi-hi\.mp4\?v=[0-9a-f]{16}$/)
  await expect(page.locator('.home-film')).toHaveAttribute('data-shown', 'true')
  expect(requests).toContain('/film/parchi-hi.mp4')
})

test('a film that cannot be loaded leaves the hero', async ({ page }) => {
  await page.route('**/film/**', (route) => route.abort())
  await page.goto('/')
  await playButton(page).click()
  await expect(page.locator('.home-film')).toBeHidden()
  await expect(playButton(page)).toHaveCount(0)
  await expect(page.locator('.home-film video')).toHaveCount(0)
  await expect(h1(page)).toHaveText(HOME)
  await expect(page.locator('.home-slip')).toBeVisible()
})

test('without a connection there is no button, and it comes back with one', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await context.setOffline(true)
  await expect(playButton(page)).toHaveCount(0)
  await context.setOffline(false)
  await expect(playButton(page)).toBeVisible()
})

test('when the browser will not start it, the button stays', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  })
  await page.goto('/')
  await page.waitForTimeout(5000)
  await expect(playButton(page)).toBeVisible()
  await expect(page.locator('.home-film')).toHaveCSS('opacity', '0')
})

test('on a phone it has a box of its own under the buttons, with its poster', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const requests = filmRequests(page)
  await page.goto('/')
  await expect(video(page)).toHaveAttribute('poster', /poster-en\.jpg/)
  await page.waitForTimeout(5000)
  // below the fold: not started, and only the poster asked for
  expect(requests.filter((path) => path.endsWith('.mp4'))).toEqual([])
  const [check, button, film, stage] = await Promise.all(
    ['#home-hero-check', '.home-film-btn', '.home-film', '.home-stage'].map(async (s) => (await page.locator(s).boundingBox())!),
  )
  expect(check.y).toBeGreaterThan(stage.y + stage.height)
  expect(button.y).toBeGreaterThan(check.y)
  expect(film.y).toBeGreaterThan(button.y)
  expect(film.width / film.height).toBeCloseTo(16 / 9, 1)
  await page.locator('.home-film').scrollIntoViewIfNeeded()
  await started(page)
  // at the end the poster is back
  await video(page).evaluate((v: HTMLVideoElement) => (v.currentTime = v.duration - 0.3))
  await expect(playButton(page)).toBeVisible()
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(0)
})

test('the offline worker neither keeps the film nor answers for it', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ serviceWorkers: 'allow', baseURL })
  const page = await context.newPage()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#list')
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30_000 })
  await page.goto('/')
  const fromWorker: string[] = []
  page.on('response', (r) => {
    if (r.url().includes('/film/') && r.fromServiceWorker()) fromWorker.push(r.url())
  })
  const statuses = await page.evaluate(async () => {
    const url = document.querySelector<HTMLVideoElement>('.home-film video')!.src
    const whole = await fetch(url)
    await whole.arrayBuffer()
    const part = await fetch(url, { headers: { Range: 'bytes=0-99' } })
    return [whole.status, part.status, (await part.arrayBuffer()).byteLength]
  })
  expect(statuses).toEqual([200, 206, 100])
  await playButton(page).click()
  await started(page)
  const kept = await page.evaluate(async () => {
    const all = await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map((r) => r.url)))
    return all.flat().filter((url) => url.includes('/film/'))
  })
  expect(kept).toEqual([])
  expect(fromWorker).toEqual([])
  await context.close()
})

for (const [language, button, play] of [['en', 'English', 'Play the film'], ['hi', 'हिन्दी', 'फ़िल्म चलाएँ']]) {
  for (const [screen, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
    test(`passes axe while playing and paused in ${language} on a ${screen}`, async ({ page }) => {
      test.setTimeout(60_000)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await page.getByRole('button', { name: button }).click()
      await expect(page.locator('.my-list')).toHaveCount(1)
      await page.addScriptTag({ content: AXE })
      const violations = () =>
        page.evaluate(async () => {
          const { axe } = window as unknown as { axe: { run(): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }
          return (await axe.run()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)
        })
      await page.getByRole('button', { name: play }).click()
      await expect(page.locator('.home-film')).toHaveAttribute('data-shown', 'true')
      expect(await violations()).toEqual([])
      await page.locator('.home-film-btn').click()
      await expect(page.getByRole('button', { name: play })).toBeVisible()
      expect(await violations()).toEqual([])
    })
  }
}
