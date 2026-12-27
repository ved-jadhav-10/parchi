import type { NoteCode } from '../../shared/noteCodes'
import type { Note } from '../../shared/types'

export type { NoteCode }

export const note = (code: NoteCode, params?: Note['params']): Note => (params ? { code, params } : { code })
