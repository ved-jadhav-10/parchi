import { checkSchema, jsonLoader } from './json'

export interface BannedEntry {
  so: string
  date: string
  list: string
  text: string
  ingredients: string[]
  strengths_mg?: Record<string, number>
  form?: string
}

export interface BannedData {
  schema: number
  excipient_like: string[]
  form_rules: Record<string, { routes?: string[]; forms?: string[] }>
  entries: BannedEntry[]
}

export function decodeBanned(json: unknown): BannedData {
  checkSchema('banned_fdc.json', json)
  return json as BannedData
}

export const loadBanned = jsonLoader('banned_fdc.json', decodeBanned)
