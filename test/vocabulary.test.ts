import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'

// AC-52: the template carries no client vocabulary. Static: reads the tracked tree (and new, unignored files)
// outside `.specs/`, where the record names the terms it bans.

const root = join(import.meta.dir, '..')
const self = relative(root, import.meta.path)

// Case-insensitive; identifiers (`lawsuitId`, `@lemind/x`) and pt-BR words. Accents are optional.
const terms: Record<string, RegExp> = {
  'client name': /lemind/i,
  lawsuit: /lawsuit/i,
  processo: /\bprocessos?\b/i,
  matter: /\bmatters?\b|legal[-_ ]?matter/i,
  caso: /\bcasos?\b/i,
  'legal phase': /legal[-_ ]?phase|fases? processua/i,
  'person or company contact': /contacts?[-_ ]?(person|people|company|companies)|(person|company)[-_ ]?contacts?/i,
  'pessoa fisica/juridica': /pessoa[-_ ]?(f[ií]sica|jur[ií]dica)/i,
  'sensitive data': /sensitive[-_ ]?data|dados[-_ ]?sens[ií]veis/i,
}

export const findTerms = (text: string): string[] =>
  Object.entries(terms)
    .filter(([, pattern]) => pattern.test(text))
    .map(([name]) => name)

// The registry output is generated and never hand-edited (ADR-0007), so the scan skips it.
const generated = /^packages\/(?:patterns|elements|helpers|ui)\/src\//

// The lockfile holds integrity hashes, which can spell any short word.
const skipped = (path: string) =>
  path.startsWith('.specs/') || path === 'bun.lock' || path === self || generated.test(path)

const trackedFiles = async () => {
  const run = Bun.spawn(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
    cwd: root,
    stdout: 'pipe',
  })
  const out = await new Response(run.stdout).text()
  await run.exited
  return out.split('\0').filter((path) => path && !skipped(path) && existsSync(join(root, path)))
}

describe('client vocabulary scan', () => {
  test('the tracked tree outside .specs holds none of the client terms', async () => {
    const hits: string[] = []
    for (const path of await trackedFiles()) {
      const bytes = await Bun.file(join(root, path)).bytes()
      if (bytes.includes(0)) continue
      const found = [...findTerms(path), ...findTerms(new TextDecoder().decode(bytes))]
      if (found.length) hits.push(`${path}: ${[...new Set(found)].join(', ')}`)
    }
    expect(hits).toEqual([])
  })

  test.each([
    ['const lawsuitId = 1', 'lawsuit'],
    ["import { x } from '@lemind/core'", 'client name'],
    ['Lemind', 'client name'],
    ['abrir o Processo', 'processo'],
    ['Novo Caso', 'caso'],
    ['a legal matter', 'matter'],
    ['legal_phase', 'legal phase'],
    ['contact person', 'person or company contact'],
    ['Pessoa Jurídica', 'pessoa fisica/juridica'],
    ['sensitive-data', 'sensitive data'],
    ['dados sensíveis', 'sensitive data'],
  ])('flags %p', (text, term) => {
    expect(findTerms(text)).toContain(term)
  })

  test.each(['tasks, agenda and notes', 'the process runs', 'no problem', 'a user and a workspace'])(
    'passes %p',
    (text) => {
      expect(findTerms(text)).toEqual([])
    },
  )
})
