/**
 * The template's `CHANGELOG.md` (item 9 of TPL-01): newest first, one `## <semver> — <date>` section per version, one
 * line per change, and an `Ação no projeto:` line when the project must port something by hand.
 */

export type ChangelogEntry = { version: string; heading: string; body: string }

const HEADING = /^## (\d+\.\d+\.\d+)\b.*$/

/** The entries of a changelog text, in the order written (newest first). */
export const parseChangelog = (text: string): ChangelogEntry[] => {
  const entries: ChangelogEntry[] = []
  for (const line of text.split('\n')) {
    const match = HEADING.exec(line)
    if (match) entries.push({ version: match[1] ?? '', heading: line.slice(3).trim(), body: '' })
    else if (line.startsWith('## ')) break
    else {
      const last = entries[entries.length - 1]
      if (last) last.body += `${line}\n`
    }
  }
  return entries.map((entry) => ({ ...entry, body: entry.body.trim() }))
}

/** `-1`, `0` or `1`, comparing two `major.minor.patch` versions numerically. */
export const compareVersions = (a: string, b: string): number => {
  const [x, y] = [a, b].map((version) => version.split('.').map(Number))
  for (let i = 0; i < 3; i++) {
    const diff = (x?.[i] ?? 0) - (y?.[i] ?? 0)
    if (diff !== 0) return Math.sign(diff)
  }
  return 0
}

export const isVersion = (value: unknown): value is string => typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value)
