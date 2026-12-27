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

async function fetchJson(file: string): Promise<unknown> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`)
    if (!res.ok) throw new DataLoadError(file, `HTTP ${res.status}`)
    return await res.json()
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
