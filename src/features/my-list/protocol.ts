import type { Candidate } from '../identify'

export type Request =
  | { id: number; method: 'load' }
  | { id: number; method: 'identify' | 'suggest'; text: string }
  | { id: number; method: 'pick'; text: string; candidate: Candidate }
export type Response = { id: number; ok: true; value: unknown } | { id: number; ok: false; error: string }
