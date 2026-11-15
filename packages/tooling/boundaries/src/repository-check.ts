import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { boundaryViolations } from './boundaries'
import { catalogViolations } from './catalog'
import { domPreloadViolations } from './dom-preload'
import { duplicateTestFiles } from './duplicate-files'
import { lintDrift, lintRegion, withLintRegion } from './lint-config'
import { manifestProblems, readWorkspaces, unlistedPackages } from '@tc96/package-checks'
import { readRepository } from './repository'
import { rootToolchainViolations } from './root-toolchain'

/** Every rule (B1 to B16, the listed workspaces, no duplicated test file, no DOM where nothing renders) at `root`; `[]` when it holds. */
export const repositoryViolations = (root: string): string[] => {
  const repository = readRepository(root)
  const manifestsValid = repository.workspaces.every((workspace) => manifestProblems(workspace).length === 0)
  const bunfig = readFileSync(join(root, 'bunfig.toml'), 'utf8')
  return [
    ...unlistedPackages(root, repository.workspaces),
    ...boundaryViolations(repository),
    ...duplicateTestFiles(root, repository.workspaces),
    ...domPreloadViolations(root, repository.workspaces),
    ...rootToolchainViolations(root),
    ...catalogViolations(root),
    // The generated region reads the manifests: B1 already reports why it cannot be generated.
    ...(manifestsValid ? lintDrift(bunfig, repository.workspaces) : []),
  ]
}

export type WriteLintResult = { written: boolean; problems: string[] }

/**
 * `--write-lint`: regenerates the region of `bunfig.toml [lint]` between the markers. With an invalid manifest, a
 * package outside the workspaces or no markers, it writes nothing and returns the problems.
 */
export const writeLint = (root: string): WriteLintResult => {
  const workspaces = readWorkspaces(root)
  const problems = [...unlistedPackages(root, workspaces), ...workspaces.flatMap(manifestProblems)]
  if (problems.length > 0) return { written: false, problems }

  const path = join(root, 'bunfig.toml')
  const bunfig = readFileSync(path, 'utf8')
  let next: string
  try {
    next = withLintRegion(bunfig, lintRegion(workspaces))
  } catch (error) {
    return { written: false, problems: [(error as Error).message] }
  }
  if (next === bunfig) return { written: false, problems: [] }
  writeFileSync(path, next)
  return { written: true, problems: [] }
}
