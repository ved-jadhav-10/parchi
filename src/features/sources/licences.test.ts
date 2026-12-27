import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { licencesText } from '../../../data/scripts/licences-lib'

const file = readFileSync('public/third-party-licences.txt', 'utf8').replace(/\r\n/g, '\n')

describe('third-party licences', () => {
  it('covers every dependency the site is built from', () => {
    for (const name of Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).dependencies)) {
      expect(file, name).toContain(`\n${name}@`)
    }
    // the full texts, not only their names
    expect(file).toContain('SIL OPEN FONT LICENSE Version 1.1')
    expect(file).toContain('Permission is hereby granted, free of charge')
  })

  it('is current (run data/scripts/build-licences.ts if not)', () => {
    expect(file).toBe(licencesText(process.cwd()))
  })
})
