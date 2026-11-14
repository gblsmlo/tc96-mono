import type { Workspace } from '@tc96/package-checks'
import { Glob } from 'bun'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * AC-8 of CORE-04: no tooling file is copied between packages. Two files under the `test/` of any workspaces with the
 * same content are one helper that belongs in a kit (`@tc96/test-kit`). Empty files and
 * `node_modules`, `dist` and `.test-output` are skipped.
 */

const SKIPPED = new Set(['node_modules', 'dist', '.test-output'])

export const duplicateTestFiles = (root: string, workspaces: Workspace[]): string[] => {
  const byContent = new Map<string, string[]>()
  for (const { dir } of workspaces) {
    for (const file of new Glob('test/**/*').scanSync({ cwd: join(root, dir), dot: true })) {
      if (file.split('/').some((segment) => SKIPPED.has(segment))) continue
      const content = readFileSync(join(root, dir, file), 'utf8')
      if (content.trim() === '') continue
      const path = `${dir}/${file}`
      byContent.set(content, [...(byContent.get(content) ?? []), path])
    }
  }
  return [...byContent.values()]
    .filter((paths) => paths.length > 1)
    .map((paths) => paths.sort())
    .sort((a, b) => (a[0] ?? '').localeCompare(b[0] ?? ''))
    .map((paths) => `${paths.join(', ')}: the same content (a shared test file lives in a kit, AC-8)`)
}
