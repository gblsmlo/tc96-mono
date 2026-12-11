/**
 * Checks the root AGENTS.md: section sizes, links in the agent docs, prose copied into a linked doc, and a word
 * ceiling for every AGENTS.md (600 for the root, 500 for a nested one).
 * Overlap ignores fenced code, inline code, and markdown links, including the link label. A hit is 12
 * consecutive tokens shared with a linked doc.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const GRAM = 12
const ROOT_WORDS_LIMIT = 600
const NESTED_WORDS_LIMIT = 500
const SKIPPED_FOLDERS = new Set(['node_modules', 'dist'])

const stripProse = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/`[^`]+`/g, ' ')

const tokens = (text: string) =>
  stripProse(text)
    .toLowerCase()
    .match(/[a-z0-9_@./:+-]{2,}/g) ?? []

const grams = (items: string[], size: number) => {
  const found = new Set<string>()
  for (let i = 0; i <= items.length - size; i++) found.add(items.slice(i, i + size).join('\0'))
  return found
}

const linesOf = (text: string) => {
  const lines = text.split(/\r?\n/)
  if (lines.at(-1) === '') lines.pop()
  return lines
}

const wordsOf = (text: string) => text.split(/\s+/).filter((word) => word.length > 0)

const slug = (heading: string) =>
  heading
    .replace(/^#+\s*/, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')

const headingSlugs = (text: string) =>
  new Set(
    linesOf(text)
      .filter((line) => line.startsWith('#'))
      .map(slug),
  )

const exists = (path: string) => statSync(path, { throwIfNoEntry: false }) !== undefined

/** Every AGENTS.md under `dir`, root included, skipping dependency, build and dot folders. */
const agentsFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      if (entry.isDirectory())
        return entry.name.startsWith('.') || SKIPPED_FOLDERS.has(entry.name) ? [] : agentsFiles(join(dir, entry.name))
      return entry.name === 'AGENTS.md' ? [join(dir, entry.name)] : []
    })

const scanFiles = (root: string) => {
  const docs = join(root, 'docs')
  const names = statSync(docs, { throwIfNoEntry: false })?.isDirectory()
    ? readdirSync(docs)
        .filter((name) => name.endsWith('.md'))
        .sort()
    : []
  const nested = agentsFiles(root).filter((path) => path !== join(root, 'AGENTS.md'))
  return [join(root, 'AGENTS.md'), join(root, 'README.md'), ...nested, ...names.map((name) => join(docs, name))]
}

/** Runs the check against a repository root and returns the report plus the exit code. */
export const checkAgentDocs = (root: string): { exitCode: number; lines: string[] } => {
  const agentsPath = join(root, 'AGENTS.md')
  const text = readFileSync(agentsPath, 'utf8')
  const lines: string[] = []
  const log = (line: string) => lines.push(line)
  log(`file\t${relative(root, agentsPath)}`)
  log(`lines\t${linesOf(text).length}`)
  log(`words\t${wordsOf(text).length}`)
  log(`bytes\t${Buffer.byteLength(text)}`)
  log('SECTION\tlines\twords')
  for (const part of text.split(/(?=^## )/m)) {
    const partLines = linesOf(part)
    log(`${partLines[0]?.slice(0, 60) ?? ''}\t${partLines.length}\t${wordsOf(part).length}`)
  }
  const longBullets = linesOf(text)
    .map((line, index) => [index + 1, wordsOf(line).length] as const)
    .filter(([_, count]) => count >= 120)
    .filter(([index]) => linesOf(text)[index - 1]?.startsWith('- '))
  log(`bullets_120_or_more\t${longBullets.length}`)
  for (const [index, count] of longBullets) log(`bullet\tL${index}\t${count}`)

  let missing = 0
  for (const source of scanFiles(root)) {
    if (!statSync(source, { throwIfNoEntry: false })?.isFile()) {
      missing += 1
      log(`missing_scan_file\t${relative(root, source)}`)
      continue
    }
    const body = readFileSync(source, 'utf8')
    for (const match of body.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      const href = match[1] ?? ''
      if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:')) continue
      const [path, frag] = href.split('#')
      if (!path) continue
      const target = resolve(join(source, '..'), path)
      if (!exists(target)) {
        missing += 1
        log(`missing_file\t${relative(root, source)}\t${href}`)
        continue
      }
      if (frag && target.endsWith('.md') && !headingSlugs(readFileSync(target, 'utf8')).has(frag)) {
        missing += 1
        log(`missing_anchor\t${relative(root, source)}\t${href}`)
      }
    }
  }
  log(`broken_links\t${missing}`)

  let overLimit = 0
  for (const path of agentsFiles(root)) {
    const words = wordsOf(readFileSync(path, 'utf8')).length
    const limit = path === agentsPath ? ROOT_WORDS_LIMIT : NESTED_WORDS_LIMIT
    if (words > limit) overLimit += 1
    log(`ceiling\t${relative(root, path)}\t${words}\t${limit}`)
  }

  const own = grams(tokens(text), GRAM)
  const seen = new Set<string>()
  let overlap = 0
  for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const href = match[1] ?? ''
    if (href.startsWith('http://') || href.startsWith('https://')) continue
    const path = href.split('#')[0] ?? ''
    const target = join(root, path)
    if (!path || seen.has(target) || resolve(target) === resolve(agentsPath)) continue
    if (!exists(target) || !statSync(target).isFile()) continue
    seen.add(target)
    const shared = [...grams(tokens(readFileSync(target, 'utf8')), GRAM)].filter((gram) => own.has(gram))
    overlap += shared.length
    log(`overlap12\t${path}\t${shared.length}`)
  }
  log(`overlap12_total\t${overlap}`)
  return { exitCode: missing || overlap || overLimit ? 1 : 0, lines }
}

if (import.meta.main) {
  const { exitCode, lines } = checkAgentDocs(resolve(import.meta.dir, '../../../..'))
  for (const line of lines) console.log(line)
  process.exit(exitCode)
}
