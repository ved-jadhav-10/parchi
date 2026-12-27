// The NHS terms (clause 3.6(b)) do not allow adapted content to be attributed to the NHS, or to cite it as the source.
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { classNames } from '../../shared/i18n/classes'
import { messages } from '../../shared/i18n/messages'
import { noteMessages } from '../../shared/i18n/notes'
import { sourcesMessages } from '../../shared/i18n/sources'

const NHS = /\bNHS\b|National Health Service/i

describe('the NHS is never presented as a source', () => {
  it('not in any interface text', () => {
    for (const [key, m] of Object.entries({ ...classNames, ...messages, ...noteMessages, ...sourcesMessages })) {
      expect(`${m.en} ${m.hi}`, key).not.toMatch(NHS)
    }
    expect(readFileSync('src/features/sources/SourcesPage.tsx', 'utf8')).not.toMatch(NHS)
  })

  it('not in any data the app loads, where nhs.uk pages are only further reading', () => {
    for (const file of readdirSync('public/data')) {
      const text = readFileSync(`public/data/${file}`, 'utf8')
      // a web address, and naming the site a link goes to, are not attribution
      expect(text.replace(/https?:\/\/[^"\s]+|\(nhs\.uk\)/g, ''), file).not.toMatch(NHS)
      for (const [, label, url] of text.matchAll(/"label":"([^"]*)","url":"([^"]*)"/g)) {
        if (url.includes('nhs.uk')) expect(label, url).toMatch(/^Further reading: .+ \(nhs\.uk\)$/)
      }
    }
  })
})
