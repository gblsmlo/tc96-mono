/**
 * The template's `CHANGELOG.md` (item 9 of TPL-01): newest first, one `## <semver> — <date>` section per version, one
 * line per change, and an `Ação no projeto:` line when the project must port something by hand. Only released
 * `major.minor.patch` versions count: a `## Unreleased` section, or a prerelease (`## 1.0.0-rc.1`), is skipped, so a
 * project never ports what was not released.
 */

export type ChangelogEntry = { version: string; heading: string; body: string }

const VERSION = /^\d+\.\d+\.\d+$/
// A heading whose first word is a released version: `## 0.2.0 — 2026-12-01`.
const RELEASED = /^## (\d+\.\d+\.\d+)(?:\s|$)/

export const isVersion = (value: unknown): value is string => typeof value === 'string' && VERSION.test(value)

/** The released entries of a changelog text, in the order written; any other `## ` section and its body are skipped. */
export const parseChangelog = (text: string): ChangelogEntry[] => {
  const entries: ChangelogEntry[] = []
  let current: ChangelogEntry | undefined
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) {
      const match = RELEASED.exec(line)
      current = match ? { version: match[1] ?? '', heading: line.slice(3).trim(), body: '' } : undefined
      if (current) entries.push(current)
    } else if (current) current.body += `${line}\n`
  }
  return entries.map((entry) => ({ ...entry, body: entry.body.trim() }))
}

/** `-1`, `0` or `1`, comparing two released `major.minor.patch` versions numerically. */
export const compareVersions = (a: string, b: string): number => {
  const [x, y] = [a, b].map((version) => version.split('.').map(Number))
  for (let i = 0; i < 3; i++) {
    const diff = (x?.[i] ?? 0) - (y?.[i] ?? 0)
    if (diff !== 0) return Math.sign(diff)
  }
  return 0
}

/** The entry with the highest version, whatever the order written; `undefined` for no entry. */
export const latestEntry = (entries: ChangelogEntry[]): ChangelogEntry | undefined =>
  entries.reduce<ChangelogEntry | undefined>(
    (latest, entry) => (latest === undefined || compareVersions(entry.version, latest.version) > 0 ? entry : latest),
    undefined,
  )
