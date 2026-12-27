import { afterEach, describe, expect, it, vi } from 'vitest'
import { DataLoadError, jsonLoader } from './json'

describe('jsonLoader', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('retries after a failure and then loads only once', async () => {
    const fetch = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ ok: true, json: async () => ({ n: 1 }) })
    vi.stubGlobal('fetch', fetch)
    const load = jsonLoader('x.json', (j) => j as { n: number })
    await expect(load()).rejects.toThrow(DataLoadError)
    await expect(load()).resolves.toEqual({ n: 1 })
    await load()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('names the file and status on an HTTP error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    await expect(jsonLoader('y.json', (j) => j)()).rejects.toThrow('Could not load y.json: HTTP 404')
  })
})
