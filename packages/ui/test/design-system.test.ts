import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

// ADR-0007, static checks of the design system: every pattern of the registry is installed (C03), an upward import
// fails lint (C04) and generated code is not formatted (I44). The registry index is read from the installed
// `@tc96/parttens` package, so these tests stay offline.

const root = join(import.meta.dir, '..', '..', '..')
const registry = join(root, 'node_modules', '@tc96', 'parttens', 'registry')

type Item = { files: { target: string }[]; registryDependencies?: string[] }
const readItem = (name: string) => Bun.file(join(registry, `${name}.json`)).json() as Promise<Item>

// `aggregate` is the barrel the CLI writes, and `view` is an alias of `collection-views`.
const patterns = () =>
  readdirSync(registry)
    .map((file) => file.replace(/\.json$/, ''))
    .filter((name) => !['aggregate', 'view'].includes(name))

const targetPath = (target: string) => join(root, target.replace(/^~\//, ''))

describe('every pattern of the registry is installed (AC-53, C03)', () => {
  test('the registry publishes the patterns the CLI lists', () => {
    expect(patterns().length).toBeGreaterThanOrEqual(13)
  })

  for (const name of patterns()) {
    test(`${name}: every file it writes exists, and so does each COSS component it needs`, async () => {
      const item = await readItem(name)
      const missing = item.files.map((file) => targetPath(file.target)).filter((path) => !existsSync(path))
      const coss = (item.registryDependencies ?? [])
        .map((dependency) => dependency.replace(/^@coss\//, ''))
        .filter((component) => !existsSync(join(root, 'packages', 'ui', 'src', `${component}.tsx`)))
      expect({ missing, coss }).toEqual({ missing: [], coss: [] })
    })
  }

  test('the barrel exports every installed pattern', async () => {
    const barrel = await Bun.file(join(root, 'packages', 'patterns', 'src', 'index.ts')).text()
    const aggregate = (await Bun.file(join(registry, 'aggregate.json')).json()) as { content: string }
    const exported = [...aggregate.content.matchAll(/from '(\.\/[^']+)'/g)].map((match) => match[1])
    expect(exported.filter((path) => !barrel.includes(`'${path}'`))).toEqual([])
  })
})

describe('registry output is not formatted (I44)', () => {
  test('fmt.ignorePatterns lists the three generated folders', async () => {
    const config = await Bun.file(join(root, 'vite.config.ts')).text()
    expect(config).toContain("'packages/{patterns,elements,helpers}/src/**'")
  })
})

describe('imports go down only (AC-53, C04)', () => {
  const lint = async (file: string, source: string) => {
    const path = join(root, file)
    await Bun.write(path, source)
    try {
      const run = Bun.spawn([join(root, 'node_modules', '.bin', 'vp'), 'lint', file], {
        cwd: root,
        stdout: 'pipe',
        stderr: 'pipe',
      })
      await run.exited
      return run.exitCode
    } finally {
      rmSync(path, { force: true })
    }
  }

  const planted: [string, string, string, number][] = [
    [
      'utils → ui',
      'packages/utils/src/planted.ts',
      "import { Button } from '@tc96/ui/button'\nexport const x = Button\n",
      1,
    ],
    [
      'ui → elements',
      'packages/ui/src/planted.ts',
      "import { Text } from '@tc96/elements/text'\nexport const x = Text\n",
      1,
    ],
    [
      'elements → patterns',
      'packages/elements/src/planted.ts',
      "import { StateSurface } from '@tc96/patterns'\nexport const x = StateSurface\n",
      1,
    ],
    [
      'helpers → react',
      'packages/helpers/src/planted.ts',
      "import { useState } from 'react'\nexport const x = useState\n",
      1,
    ],
    [
      'patterns → utils (allowed)',
      'packages/patterns/src/planted.ts',
      "import { cn } from '@tc96/utils'\nexport const x = cn\n",
      0,
    ],
  ]

  for (const [name, file, source, exit] of planted) {
    test(`${name} ${exit === 0 ? 'passes' : 'fails'} lint`, async () => {
      expect(await lint(file, source)).toBe(exit)
    }, 60_000)
  }
})
