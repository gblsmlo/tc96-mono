import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'

const srcDir = `${import.meta.dir}/../src`
const scan = (pattern: string) => Array.fromAsync(new Glob(pattern).scan(srcDir))

// The names a barrel exports: every identifier of its `export { ... }` lists and `export const|function` lines.
function exportedNames(source: string): string[] {
  const listed = [...source.matchAll(/export\s*(?:type\s*)?\{([^}]*)\}/g)].flatMap((match) =>
    (match[1] ?? '').split(',').map(
      (part) =>
        part
          .trim()
          .split(/\s+as\s+/)
          .pop()
          ?.replace(/^type\s+/, '') ?? '',
    ),
  )
  const declared = [...source.matchAll(/export\s+(?:const|function|class)\s+(\w+)/g)].map((match) => match[1] ?? '')
  return [...listed, ...declared].filter(Boolean)
}

describe('loaders and server functions (I33)', () => {
  test('no file under src/routes uses useLoaderData', async () => {
    const files = await scan('routes/**/*.{ts,tsx}')
    const offenders: string[] = []
    for (const file of files) {
      if (file === 'routeTree.gen.ts') continue
      if ((await Bun.file(`${srcDir}/${file}`).text()).includes('useLoaderData')) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  test('no file under src/routes calls a data server function', async () => {
    // The only server functions a route may name are the auth ones (the two guards and logout); anything else
    // ending in `Fn` is a data server function, which a loader must reach through a query, not call.
    const authFns = ['getAppContextFn', 'getOnboardingFn', 'logoutFn']
    const files = await scan('routes/**/*.{ts,tsx}')
    const offenders: string[] = []
    for (const file of files) {
      const source = await Bun.file(`${srcDir}/${file}`).text()
      for (const match of source.matchAll(/\b(\w+Fn)\s*\(/g)) {
        if (!authFns.includes(match[1] ?? '')) offenders.push(`${file}: ${match[1]}`)
      }
    }
    expect(offenders).toEqual([])
  })

  test('no non-auth barrel exports a name ending in Fn', async () => {
    const barrels = (await scan('features/*/index.ts')).filter((file) => file !== 'features/auth/index.ts')
    expect(barrels.length).toBeGreaterThan(0)
    const offenders: string[] = []
    for (const file of barrels) {
      for (const name of exportedNames(await Bun.file(`${srcDir}/${file}`).text())) {
        if (name.endsWith('Fn')) offenders.push(`${file}: ${name}`)
      }
    }
    expect(offenders).toEqual([])
  })

  test('the name scan sees a re-exported server function', () => {
    expect(exportedNames("export { listTasksFn, type Task } from './api'")).toEqual(['listTasksFn', 'Task'])
  })
})
