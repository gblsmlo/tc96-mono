import { resolve } from 'node:path'
import { repositoryViolations, writeLint } from './repository-check'

/**
 * The entry of `@tc96/boundaries` (the runner of TPL-01, item 5), run by its file path from the repository root:
 *   bun packages/tooling/boundaries/src/cli.ts               checks B1 to B16 and lists every violation
 *   bun packages/tooling/boundaries/src/cli.ts --write-lint  regenerates the [lint] region of bunfig.toml
 * It exits 1 on a violation, an invalid manifest or an unknown argument, and writes nothing then.
 */

export const USAGE = 'Usage: bun packages/tooling/boundaries/src/cli.ts [--write-lint]'

export type CliIo = { root: string; log: (line: string) => void; error: (line: string) => void }

/** Runs the command for `args` (the arguments after the file path) and returns the exit code. */
export const main = (args: string[], { root, log, error }: CliIo): number => {
  if (args.length === 0) {
    const violations = repositoryViolations(root)
    for (const violation of violations) error(violation)
    if (violations.length > 0) return 1
    log('boundaries: every rule holds')
    return 0
  }
  if (args.length === 1 && args[0] === '--write-lint') {
    const { written, problems } = writeLint(root)
    for (const problem of problems) error(problem)
    if (problems.length > 0) return 1
    log(written ? 'bunfig.toml: [lint] regenerated' : 'bunfig.toml: [lint] already up to date')
    return 0
  }
  error(`Unknown arguments: ${args.join(' ')}\n${USAGE}`)
  return 1
}

if (import.meta.main) {
  process.exit(
    main(Bun.argv.slice(2), { root: resolve(import.meta.dir, '../../../..'), log: console.log, error: console.error }),
  )
}
