import { describe, expect, test } from 'bun:test'

const appDir = `${import.meta.dir}/..`

describe('the README (I80)', () => {
  test('every route file it names exists under src/routes, and it names no users route or feature', async () => {
    const readme = await Bun.file(`${appDir}/README.md`).text()
    const routeFiles = [...readme.matchAll(/^\s{2,}(\S+\.tsx?)\s/gm)].map((match) => match[1] ?? '')
    expect(routeFiles.length).toBeGreaterThan(10)

    const missing: string[] = []
    for (const file of routeFiles) {
      if (!(await Bun.file(`${appDir}/src/routes/${file}`).exists())) missing.push(file)
    }
    expect(missing).toEqual([])

    expect(readme).not.toMatch(/\busers\b/i)
    expect(readme).not.toMatch(/\bfeatures\/users\b/)
  })

  test('every feature folder it lists exists', async () => {
    const readme = await Bun.file(`${appDir}/README.md`).text()
    const features = [...readme.matchAll(/^ {2}([a-z-]+)\/ /gm)].map((match) => match[1] ?? '')
    expect(features.length).toBeGreaterThan(8)
    const missing: string[] = []
    for (const name of features) {
      if (!(await Bun.file(`${appDir}/src/features/${name}/index.ts`).exists())) missing.push(name)
    }
    expect(missing).toEqual([])
  })
})
