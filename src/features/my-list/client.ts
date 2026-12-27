import type { IdentifiedItem } from '../../shared/types'
import type { Candidate, Suggestion } from '../identify'
import type { Request, Response } from './protocol'

export interface Matcher {
  load(): Promise<{ ayurveda: boolean }>
  identify(text: string): Promise<IdentifiedItem>
  suggest(text: string): Promise<Suggestion[]>
  pick(raw: string, candidate: Candidate): Promise<IdentifiedItem>
}

type Body = Request extends infer R ? (R extends Request ? Omit<R, 'id'> : never) : never

function createMatcher(): Matcher {
  const worker = new Worker(new URL('./identify.worker.ts', import.meta.url), { type: 'module' })
  const waiting = new Map<number, { resolve(v: never): void; reject(e: Error): void }>()
  let nextId = 0

  worker.onmessage = ({ data }: MessageEvent<Response>) => {
    const call = waiting.get(data.id)
    waiting.delete(data.id)
    if (data.ok) call?.resolve(data.value as never)
    else call?.reject(new Error(data.error))
  }
  worker.onerror = () => {
    for (const call of waiting.values()) call.reject(new Error('The search did not start'))
    waiting.clear()
  }

  const send = <T>(request: Body) =>
    new Promise<T>((resolve, reject) => {
      const id = ++nextId
      waiting.set(id, { resolve, reject })
      worker.postMessage({ ...request, id })
    })

  return {
    load: () => send<{ ayurveda: boolean }>({ method: 'load' }),
    identify: (text) => send<IdentifiedItem>({ method: 'identify', text }),
    suggest: (text) => send<Suggestion[]>({ method: 'suggest', text }),
    pick: (text, candidate) => send<IdentifiedItem>({ method: 'pick', text, candidate }),
  }
}

let matcher: Matcher | null = null
export const getMatcher = (): Matcher => (matcher ??= createMatcher())
