import { UPDATE_CHANNEL } from '../offline'

export class DataLoadError extends Error {
  readonly file: string

  constructor(file: string, reason: string, cause?: unknown) {
    super(`Could not load ${file}: ${reason}`, { cause })
    this.name = 'DataLoadError'
    this.file = file
  }
}

export function checkSchema(file: string, json: unknown): void {
  const schema = (json as { schema?: unknown } | null)?.schema
  if (schema !== 1) throw new DataLoadError(file, `unsupported data schema ${String(schema)}`)
}

/** Set by the build: what each data file held when this code was built. */
declare const __DATA_HASHES__: Record<string, string> | undefined

async function request(url: string, file: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init)
  if (!res.ok) throw new DataLoadError(file, `HTTP ${res.status}`)
  return res
}

async function sha256(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Data from another release than this code is refused: it is never read by code it was not built with. */
async function fetchJson(file: string): Promise<unknown> {
  try {
    const version = typeof __DATA_HASHES__ === 'undefined' ? undefined : __DATA_HASHES__[file]
    const url = `${import.meta.env.BASE_URL}data/${file}${version ? `?v=${version}` : ''}`
    let res = await request(url, file)
    // crypto.subtle is only there on https and localhost
    if (!version || !globalThis.crypto?.subtle) return await res.json()
    let bytes = await res.arrayBuffer()
    if (!(await sha256(bytes)).startsWith(version)) {
      // an old copy somewhere on the way; ask again past it
      res = await request(url, file, { cache: 'reload' })
      bytes = await res.arrayBuffer()
      if (!(await sha256(bytes)).startsWith(version)) {
        const channel = new BroadcastChannel(UPDATE_CHANNEL)
        channel.postMessage('stale')
        channel.close()
        throw new DataLoadError(file, 'from another version of the app')
      }
    }
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch (e) {
    throw e instanceof DataLoadError ? e : new DataLoadError(file, e instanceof Error ? e.message : String(e), e)
  }
}

/** A loader that fetches and decodes once. A failure is not cached, so calling again retries. */
export function jsonLoader<T>(file: string, decode: (json: unknown) => T): () => Promise<T> {
  let cached: Promise<T> | null = null
  return () => {
    cached ??= fetchJson(file)
      .then(decode)
      .catch((e: unknown) => {
        cached = null
        throw e
      })
    return cached
  }
}
