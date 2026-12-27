// Building the index over 32k brands takes long enough to stall typing, so it runs off the main thread.
import { loadIdentifier, type Identifier } from '../identify'
import type { Request, Response } from './protocol'

const scope = self as unknown as { onmessage: (e: MessageEvent<Request>) => void; postMessage(r: Response): void }

function run(identifier: Identifier, request: Request): unknown {
  switch (request.method) {
    case 'load':
      return { ayurveda: identifier.ayurvedaAvailable }
    case 'identify':
      return identifier.identify(request.text)
    case 'pick':
      return identifier.itemFromCandidate(request.text, request.candidate)
    case 'suggest':
      return identifier.suggest(request.text)
  }
}

// Without the Ayurveda file loadIdentifier would rebuild on every call; only a 'load' (the retry) asks again.
let built: Promise<Identifier> | null = null

scope.onmessage = async ({ data }) => {
  try {
    if (data.method === 'load' || !built) built = loadIdentifier()
    const identifier = await built.catch((e: unknown) => {
      built = null
      throw e
    })
    scope.postMessage({ id: data.id, ok: true, value: run(identifier, data) })
  } catch (e) {
    scope.postMessage({ id: data.id, ok: false, error: e instanceof Error ? e.message : String(e) })
  }
}
