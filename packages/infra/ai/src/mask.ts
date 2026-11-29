type Kind = 'CPF' | 'CNPJ' | 'EMAIL' | 'PHONE' | 'OAB'

const KINDS: readonly Kind[] = ['CPF', 'CNPJ', 'EMAIL', 'PHONE', 'OAB']

const anyCase = (word: string) =>
  word
    .split('')
    .map((letter) => `[${letter.toUpperCase()}${letter.toLowerCase()}]`)
    .join('')

const UF_CODES = 'AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO'.split('|')
const UF_ANY_CASE = UF_CODES.map(anyCase).join('|')
const OAB_SEP = '(?:[\\s/:\\-]|n[º°]|no|n)*'
const OAB_NUMBER = '(?:\\d{1,3}(?:\\.\\d{3})+|\\d{2,6})'
const OAB_WORD = anyCase('OAB')
// A lowercase UF is read only glued to `/` or `-`: a spaced `se` after a number is the word, not Sergipe.
const OAB_UF = `(?:(?<=[/\\-])(?:${UF_ANY_CASE})|(?:${UF_CODES.join('|')}))`
const NOT_DIGIT_BEFORE = '(?<!\\d)'
const NOT_DIGIT_AFTER = '(?!\\d)'
const NOT_WORD_BEFORE = '(?<![A-Za-z0-9])'
const NOT_WORD_AFTER = '(?![A-Za-z0-9])'

// Alternation order is priority: a placeholder is skipped, then the longest, most specific shapes come first.
const PATTERNS: ReadonlyArray<readonly [Kind | 'KEEP', string]> = [
  ['KEEP', `\\[(?:${KINDS.join('|')})_\\d+\\]`],
  ['EMAIL', '[\\p{L}\\p{N}._%+\\-]{1,64}@[\\p{L}\\p{N}\\-]{1,63}(?:\\.[\\p{L}\\p{N}\\-]{1,63}){1,8}'],
  [
    'OAB',
    [
      `${NOT_WORD_BEFORE}${OAB_WORD}${OAB_SEP}${OAB_UF}${OAB_SEP}${OAB_NUMBER}${NOT_DIGIT_AFTER}`,
      `${NOT_WORD_BEFORE}${OAB_WORD}${OAB_SEP}${OAB_NUMBER}${OAB_SEP}${OAB_UF}${NOT_WORD_AFTER}`,
      `${NOT_WORD_BEFORE}${OAB_WORD}${OAB_SEP}${OAB_NUMBER}${NOT_DIGIT_AFTER}`,
      `${NOT_DIGIT_BEFORE}${OAB_NUMBER}${OAB_SEP}${OAB_UF}${OAB_SEP}${OAB_WORD}${NOT_WORD_AFTER}`,
    ].join('|'),
  ],
  ['CNPJ', `${NOT_DIGIT_BEFORE}(?:\\d{2}\\.\\d{3}\\.\\d{3}/\\d{4}-\\d{2}|\\d{14})${NOT_DIGIT_AFTER}`],
  ['CPF', `${NOT_DIGIT_BEFORE}(?:\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}|\\d{11})${NOT_DIGIT_AFTER}`],
  [
    'PHONE',
    [
      NOT_DIGIT_BEFORE,
      '(?:\\+?55[\\s-]?)?',
      '(?:\\(\\d{2}\\)\\s*|\\d{2}[\\s-]?)',
      '(?:9\\d{4}|\\d{4})[\\s-]?\\d{4}',
      NOT_DIGIT_AFTER,
    ].join(''),
  ],
]

const MASK_PATTERN = new RegExp(PATTERNS.map(([, source], index) => `(?<g${index}>${source})`).join('|'), 'gu')
const PLACEHOLDER_PATTERN = new RegExp(`\\[(${KINDS.join('|')})_(\\d+)\\]`, 'g')

const kindOf = (groups: Record<string, string | undefined>): Kind | 'KEEP' => {
  for (const [index, [kind]] of PATTERNS.entries()) if (groups[`g${index}`] !== undefined) return kind
  return 'KEEP'
}

export type Masker = {
  /** Moves the numbering above the placeholders already in `texts`, so a literal `[CPF_3]` is never reissued. */
  reserve: (texts: readonly string[]) => void
  mask: (text: string) => string
  restore: (answer: string) => string
  longestPlaceholder: () => number
}

/** One numbering and one restore map for every text it masks, however many calls it takes. */
export const createMasker = (): Masker => {
  const next = new Map<Kind, bigint>(KINDS.map((kind) => [kind, 1n]))
  const placeholderOf = new Map<string, string>()
  const originalOf = new Map<string, string>()
  let longest = 0

  return {
    reserve: (texts) => {
      for (const text of texts)
        for (const [, kind, n] of text.matchAll(PLACEHOLDER_PATTERN)) {
          const used = BigInt(n as string) + 1n
          if (used > (next.get(kind as Kind) as bigint)) next.set(kind as Kind, used)
        }
    },
    mask: (text) =>
      text.replace(MASK_PATTERN, (...args) => {
        const groups = args.at(-1) as Record<string, string | undefined>
        const value = args[0] as string
        const kind = kindOf(groups)
        if (kind === 'KEEP') return value
        const known = placeholderOf.get(`${kind}:${value}`)
        if (known) return known
        const n = next.get(kind) as bigint
        next.set(kind, n + 1n)
        const placeholder = `[${kind}_${n}]`
        placeholderOf.set(`${kind}:${value}`, placeholder)
        originalOf.set(placeholder, value)
        longest = Math.max(longest, placeholder.length)
        return placeholder
      }),
    restore: (answer) =>
      originalOf.size === 0 ? answer : answer.replace(PLACEHOLDER_PATTERN, (match) => originalOf.get(match) ?? match),
    longestPlaceholder: () => longest,
  }
}

export type IdentifierKind = 'cpf' | 'cnpj' | 'oab' | 'email' | 'phone'
export type DetectedIdentifier = { kind: IdentifierKind; value: string }

/** The identifiers the masking would swap, in order of appearance, with a placeholder already in the text skipped. */
export const detectIdentifiers = (text: string): DetectedIdentifier[] => {
  const found: DetectedIdentifier[] = []
  for (const match of text.matchAll(MASK_PATTERN)) {
    const kind = kindOf(match.groups ?? {})
    if (kind !== 'KEEP') found.push({ kind: kind.toLowerCase() as IdentifierKind, value: match[0] })
  }
  return found
}

type Masked = { texts: string[]; restore: (answer: string) => string; longestPlaceholder: number }

/** One call over several texts: shared numbering and one `restore`; `n` starts above placeholders already present. */
export const maskMany = (texts: readonly string[]): Masked => {
  const masker = createMasker()
  masker.reserve(texts)
  const maskedTexts = texts.map(masker.mask)
  return { texts: maskedTexts, restore: masker.restore, longestPlaceholder: masker.longestPlaceholder() }
}

const stringsOf = (value: unknown, found: string[] = []): string[] => {
  if (typeof value === 'string') found.push(value)
  else if (Array.isArray(value)) for (const item of value) stringsOf(item, found)
  else if (value && typeof value === 'object')
    for (const [key, item] of Object.entries(value)) {
      found.push(key)
      stringsOf(item, found)
    }
  return found
}

/** Masks every string value and key of a JSON value; numbers stay, as in a prompt. */
export const maskDeep = (masker: Masker, value: unknown): unknown => {
  masker.reserve(stringsOf(value))
  const walk = (node: unknown): unknown => {
    if (typeof node === 'string') return masker.mask(node)
    if (Array.isArray(node)) return node.map(walk)
    if (node && typeof node === 'object')
      return Object.fromEntries(Object.entries(node).map(([key, item]) => [masker.mask(key), walk(item)]))
    return node
  }
  return walk(value)
}

/** Swaps CPF, CNPJ, e-mail, phone and OAB numbers for `[KIND_n]`; `restore(maskIdentifiers(x).text) === x`. */
export const maskIdentifiers = (text: string): { text: string; restore: (answer: string) => string } => {
  const { texts, restore } = maskMany([text])
  return { text: texts[0] as string, restore }
}

/** Restores chunk by chunk, holding back a tail that may be a placeholder cut by the chunk boundary. */
export const createStreamRestorer = (restore: (text: string) => string, longestPlaceholder: number) => {
  let pending = ''
  return {
    push(chunk: string): string {
      const joined = pending + chunk
      const open = joined.lastIndexOf('[')
      const cutInsidePlaceholder =
        open >= 0 && joined.indexOf(']', open) === -1 && joined.length - open < longestPlaceholder
      pending = cutInsidePlaceholder ? joined.slice(open) : ''
      return restore(cutInsidePlaceholder ? joined.slice(0, open) : joined)
    },
    flush(): string {
      const rest = pending
      pending = ''
      return restore(rest)
    },
  }
}
