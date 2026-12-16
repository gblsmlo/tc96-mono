/**
 * The environment for a git subprocess that must act on the folder it runs in, and nowhere else.
 *
 * Inside a git hook (a pre-push running the tests, say), git exports `GIT_DIR` and its siblings; a child git
 * inherits them and reads or writes the repository of the hook instead of its own `cwd`. `gitEnv` drops every
 * variable that selects a repository, so `git init` or `git ls-files` in a scratch folder stays in that folder.
 */
export const gitEnv = (env: Record<string, string | undefined> = process.env): Record<string, string> =>
  Object.fromEntries(
    Object.entries(env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && !REPOSITORY_SELECTORS.has(entry[0]),
    ),
  )

// The output of `git rev-parse --local-env-vars` (git 2.56), which git's own scripts unset for the same reason.
const REPOSITORY_SELECTORS = new Set([
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_CONFIG',
  'GIT_CONFIG_PARAMETERS',
  'GIT_CONFIG_COUNT',
  'GIT_OBJECT_DIRECTORY',
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_IMPLICIT_WORK_TREE',
  'GIT_GRAFT_FILE',
  'GIT_INDEX_FILE',
  'GIT_NO_REPLACE_OBJECTS',
  'GIT_REPLACE_REF_BASE',
  'GIT_PREFIX',
  'GIT_SHALLOW_FILE',
  'GIT_COMMON_DIR',
])
