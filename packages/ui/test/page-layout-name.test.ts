import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'

// "Workspace" names a group of members inside an organization (Better Auth's team). The page layout that frames a
// screen is `PageLayout`, here and in both clients: its old names coming back would make the word mean two things.

const ROOT = join(import.meta.dir, '..', '..', '..')
const SOURCES = ['apps/*/src/**/*.{ts,tsx,astro}', 'apps/*/test/**/*.{ts,tsx}', 'packages/**/src/**/*.{ts,tsx}']
const OLD_NAMES =
  /\b(WorkspaceLayout|WorkspaceProvider|useWorkspace|WorkspaceNotice|createWorkspaceStore)\b|layouts\/workspace-layout/

const offenders = async () => {
  const found: string[] = []
  for (const pattern of SOURCES) {
    for await (const path of new Bun.Glob(pattern).scan({ cwd: ROOT })) {
      if (path.includes('node_modules')) continue
      const lines = (await Bun.file(join(ROOT, path)).text()).split('\n')
      lines.forEach((line, index) => {
        if (OLD_NAMES.test(line)) found.push(`${path}:${index + 1}`)
      })
    }
  }
  return found
}

describe('the page layout keeps its name', () => {
  test('no source of the apps or packages uses the old workspace names of the page layout', async () => {
    expect(await offenders()).toEqual([])
  })

  test('the shared layout is served as @tc96/ui/layouts/page-layout', async () => {
    const layout = await import('@tc96/ui/layouts/page-layout')
    expect(Object.keys(layout).sort()).toEqual(['PageLayout', 'PageNotice', 'PageProvider', 'usePage'])
  })
})
