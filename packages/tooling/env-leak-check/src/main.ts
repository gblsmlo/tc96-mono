import { join } from 'node:path'
import { findLeaks, SERVER_CANARIES } from './leaks'

const root = join(import.meta.dir, '../../../..')

const targets = [
  { app: '@tc96/admin', clientDir: 'apps/admin/.output/public' },
  { app: '@tc96/web', clientDir: 'apps/web/dist' },
]

const env = {
  ...process.env,
  ...SERVER_CANARIES,
  PUBLIC_API_URL: 'https://api.example.invalid',
  PUBLIC_ADMIN_URL: 'https://admin.example.invalid',
}

const clientFiles = async function* (dir: string) {
  for await (const path of new Bun.Glob('**/*.{js,mjs,html,css,json,map}').scan({ cwd: dir, dot: true }))
    yield { path: join(dir, path), content: await Bun.file(join(dir, path)).text() }
}

let failed = false
for (const { app, clientDir } of targets) {
  const build = Bun.spawnSync(['bun', 'run', '--filter', app, 'build'], {
    cwd: root,
    env,
    stdout: 'ignore',
    stderr: 'pipe',
  })
  if (build.exitCode !== 0) {
    console.error(`${app}: build failed\n${build.stderr.toString()}`)
    failed = true
    continue
  }
  const files = []
  for await (const file of clientFiles(join(root, clientDir))) files.push(file)
  const leaks = findLeaks(files)
  for (const leak of leaks) console.error(`${app}: ${leak.variable} reached the browser bundle in ${leak.file}`)
  if (leaks.length > 0) failed = true
  else console.log(`${app}: ${files.length} client files, no server variable`)
}

process.exit(failed ? 1 : 0)
