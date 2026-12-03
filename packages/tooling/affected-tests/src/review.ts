import { Glob } from 'bun'

/**
 * One kind of agent review, asked for by putting its label on a pull request: the prompt file it follows, the model it
 * runs on, its turn budget, and, when set, the globs a changed file must match for the review to be worth running.
 */
export type ReviewKind = { prompt: string; model: string; maxTurns: number; paths?: string[] }

/** The reviews of `.github/agent-review/reviews.json`, by label. */
export type ReviewConfig = { labels: Record<string, ReviewKind> }

export type ReviewRoute =
  { run: true; prompt: string; model: string; maxTurns: number } | { run: false; reason: string }

export const REVIEW_DIR = '.github/agent-review'

const LABEL = /^review:[a-z][a-z0-9-]*$/
const PROMPT_FILE = /^[a-z][a-z0-9-]*\.md$/
const MODEL = /^claude-[a-z0-9-]+$/

const parseKind = (label: string, raw: unknown): ReviewKind | string => {
  if (typeof raw !== 'object' || raw === null) return `"${label}" must be an object`
  const { prompt, model, maxTurns, paths } = raw as Record<string, unknown>
  if (typeof prompt !== 'string' || !PROMPT_FILE.test(prompt))
    return `"${label}" needs "prompt": a file name in ${REVIEW_DIR}/prompts`
  if (typeof model !== 'string' || !MODEL.test(model)) return `"${label}" needs "model": a Claude model id`
  if (typeof maxTurns !== 'number' || !Number.isInteger(maxTurns) || maxTurns < 1 || maxTurns > 200)
    return `"${label}" needs "maxTurns": a whole number from 1 to 200`
  if (paths === undefined) return { prompt, model, maxTurns }
  if (!Array.isArray(paths) || paths.length === 0 || !paths.every((path) => typeof path === 'string'))
    return `"${label}" "paths" must be a non-empty list of globs`
  return { prompt, model, maxTurns, paths }
}

/**
 * Reads `.github/agent-review/reviews.json`, or returns why it is not valid. A label must start with `review:`, so a
 * label that means something else (`bug`, `e2e`) never starts an agent. The prompt is a bare file name and the model a
 * Claude id, because both reach the workflow as step outputs.
 */
export const parseReviewConfig = (raw: unknown): ReviewConfig | string => {
  if (typeof raw !== 'object' || raw === null || !('labels' in raw)) return 'the config needs a "labels" object'
  const { labels } = raw as { labels: unknown }
  if (typeof labels !== 'object' || labels === null || Array.isArray(labels))
    return '"labels" must map a label to its review'
  const parsed: Record<string, ReviewKind> = {}
  for (const [label, kind] of Object.entries(labels)) {
    if (!LABEL.test(label)) return `"${label}" is not a review label: review:<lowercase name>`
    const result = parseKind(label, kind)
    if (typeof result === 'string') return result
    parsed[label] = result
  }
  return { labels: parsed }
}

/**
 * Decides whether a label on a pull request starts an agent review. An unknown label starts nothing. A review that
 * names paths starts only when a changed file matches one of them, so a frontend review is not paid for a change
 * that touches only the api. Otherwise it starts with a one-line prompt that names the repository, the pull request
 * and the two files the agent reads: the rules every review shares, then its own focus.
 */
export const routeReview = (
  input: { label: string; files: string[]; repository: string; pr: number },
  config: ReviewConfig,
): ReviewRoute => {
  const kind = config.labels[input.label]
  if (!kind) return { run: false, reason: `${input.label} is not a review label of this repository` }
  if (kind.paths) {
    const globs = kind.paths.map((path) => new Glob(path))
    if (!input.files.some((file) => globs.some((glob) => glob.match(file))))
      return { run: false, reason: `${input.label} skipped: no changed file matches ${kind.paths.join(', ')}` }
  }
  return {
    run: true,
    prompt: `REPO: ${input.repository}. PR NUMBER: ${input.pr}. Read ${REVIEW_DIR}/prompts/common.md, then ${REVIEW_DIR}/prompts/${kind.prompt}, and review this pull request as they say.`,
    model: kind.model,
    maxTurns: kind.maxTurns,
  }
}
