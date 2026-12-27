export type Request = { id: number; method: 'load' } | { id: number; method: 'identify' | 'suggest'; text: string }
export type Response = { id: number; ok: true; value: unknown } | { id: number; ok: false; error: string }
