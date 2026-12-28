import { defineConfig } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 5391)

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/artifacts',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  // the first lookups are slow while a dozen browsers start at once
  expect: { timeout: 15_000 },
  reporter: 'list',
  // Uses the browser already installed on the machine; PW_CHANNEL=chrome to switch.
  use: { baseURL: `http://localhost:${port}`, channel: process.env.PW_CHANNEL ?? 'msedge', locale: 'en-IN', trace: 'retain-on-failure',
    // the offline worker would answer in place of the routes the specs set; its own specs allow it
    serviceWorkers: 'block' },
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 90_000,
  },
})
