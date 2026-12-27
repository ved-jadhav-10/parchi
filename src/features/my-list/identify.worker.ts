// Building the index over 32k brands takes long enough to stall typing, so it runs off the main thread.
import { loadIdentifier, type Identifier } from '../identify'
import type { Request, Response } from './protocol'

const scope = self as unknown as { onmessage: (e: MessageEvent<Request>) => void; postMessage(r: Response): void }

function run(identifier: Identifier, request: Request): unknown {
  switch (request.method) {
    case 'load':
      return null
    case 'identify':
      return identifier.identify(request.text)
    case 'suggest':
      return identifier.suggest(request.text)
  }
}

scope.onmessage = async ({ data }) => {
  try {
    const identifier = await loadIdentifier()
    scope.postMessage({ id: data.id, ok: true, value: run(identifier, data) })
  } catch (e) {
    scope.postMessage({ id: data.id, ok: false, error: e instanceof Error ? e.message : String(e) })
  }
}
