import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'

const src = join(import.meta.dir, '..', 'src')

// The kit has no build (CORE-04, decision 13): each entry resolves, through the package name, to its TypeScript
// source, as a preload in a package's bunfig.toml and an import in its tests resolve it.
describe('entries of @tc96/test-kit', () => {
  test.each([
    ['@tc96/test-kit/pglite', 'pglite.ts'],
    ['@tc96/test-kit/happy-dom', 'happy-dom.ts'],
    ['@tc96/test-kit/testing-library', 'testing-library.ts'],
  ])('%s resolves to src/%s', (specifier, file) => {
    expect(Bun.resolveSync(specifier, import.meta.dir)).toBe(join(src, file))
  })

  test('the pglite entry exports createPgliteDb, and nothing else at runtime', async () => {
    expect(Object.keys(await import('@tc96/test-kit/pglite'))).toEqual(['createPgliteDb'])
  })
})
