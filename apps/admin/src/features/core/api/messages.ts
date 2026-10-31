import { type Problem, problemCode } from './problem'

/**
 * pt-BR text for a problem. `codes` is keyed by the problem's code (`slug-taken`), `fields` by the first
 * `errors[].path` joined with a dot (`slug`, `checklist.0.title`), `status` by HTTP status.
 */
export type ProblemMessages = {
  fallback: string
  status?: Readonly<Partial<Record<number, string>>>
  codes?: Readonly<Record<string, string>>
  fields?: Readonly<Record<string, string>>
}

/**
 * The text to show for a problem, never the api's `title` or `detail`. The most specific entry wins: the code,
 * then the field a 409 or 422 points at, then the status (any 5xx falls back to the 500 entry), then `fallback`.
 */
export function problemMessage(problem: Problem, messages: ProblemMessages): string {
  const code = problemCode(problem)
  if (code && messages.codes?.[code]) return messages.codes[code]
  const field = problem.errors?.[0]?.path.join('.')
  if (field && messages.fields?.[field]) return messages.fields[field]
  const byStatus = messages.status?.[problem.status]
  if (byStatus) return byStatus
  if (problem.status >= 500 && messages.status?.[500]) return messages.status[500]
  return messages.fallback
}
