// The licence texts of what reaches the site, read from node_modules.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Dependencies of dependencies that only run while installing or under Node, so are never sent to a browser. */
const NOT_SENT = new Set(['node-fetch', 'opencollective-postinstall'])
const LICENCE_FILE = /licen[cs]e|copying|notice/i

export function licencesText(root: string): string {
  const text = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n').trim()
  const pkg = (name: string) => JSON.parse(text(join(root, 'node_modules', name, 'package.json')))

  const names = new Set<string>()
  const add = (name: string) => {
    if (names.has(name) || NOT_SENT.has(name)) return
    names.add(name)
    Object.keys(pkg(name).dependencies ?? {}).forEach(add)
  }
  Object.keys(JSON.parse(text(join(root, 'package.json'))).dependencies).forEach(add)

  /** licence files at the top of a package and beside the other files it ships, such as fonts */
  const files = (dir: string, under = ''): string[] =>
    readdirSync(join(dir, under), { withFileTypes: true }).flatMap((e) => {
      const path = under ? `${under}/${e.name}` : e.name
      if (e.isDirectory()) return e.name === 'node_modules' ? [] : files(dir, path)
      // the QuickJS files are not copied to the site (see vite.config.ts)
      return LICENCE_FILE.test(e.name) && !/quickjs/i.test(e.name) && !/\.(m?js|ts|map)$/.test(e.name) ? [path] : []
    })

  const parts = [...names].sort().map((name) => {
    const { version, license } = pkg(name)
    const dir = join(root, 'node_modules', name)
    const own = existsSync(dir) ? files(dir).sort() : []
    const body = own.length
      ? own.map((f) => `--- ${f} ---\n\n${text(join(dir, f))}`).join('\n\n')
      : 'This package holds no licence file. The licence above is the one its package.json names.'
    return `${'='.repeat(72)}\n${name}@${version}\nLicence: ${license}\n${'='.repeat(72)}\n\n${body}`
  })
  return `Third-party software and fonts used by Parchi\n\n${parts.join('\n\n\n')}\n`
}
