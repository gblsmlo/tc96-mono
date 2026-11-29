import type { z } from 'zod'
import type { AiTask } from './types'

export type AiOutputIssue = { code: string; path: (string | number)[]; message: string }

const ISSUE_MESSAGES: Record<string, string> = {
  invalid_json: 'The answer is not valid JSON',
  invalid_type: 'Wrong type',
  invalid_format: 'Wrong format',
  invalid_value: 'Value not allowed',
  invalid_union: 'No option of the union matched',
  too_big: 'Too big',
  too_small: 'Too small',
  not_multiple_of: 'Not a valid multiple',
  unrecognized_keys: 'Unrecognized keys',
  invalid_key: 'Invalid key',
  invalid_element: 'Invalid element',
}

/** Keeps the code and the path, with a fixed message: Zod messages and values quote the model answer. */
export const toOutputIssues = (issues: readonly z.core.$ZodIssue[], schemaKeys: ReadonlySet<string>): AiOutputIssue[] =>
  issues.map((issue) => ({
    code: issue.code,
    path: issue.path.map((key) => (typeof key === 'number' ? key : schemaKeys.has(String(key)) ? String(key) : '*')),
    message: ISSUE_MESSAGES[issue.code] ?? 'Invalid value',
  }))

export class AiOutputError extends Error {
  override readonly name = 'AiOutputError'
  constructor(
    readonly task: AiTask,
    readonly issues: AiOutputIssue[],
  ) {
    super(`The model answer for ${task.id} v${task.version} did not satisfy the schema`)
  }
}

const statusSuffix = (status: number | undefined) => (status ? ` with status ${status}` : '')

export class AiProviderError extends Error {
  override readonly name = 'AiProviderError'
  readonly retryable: boolean
  readonly status?: number
  constructor(
    readonly task: AiTask,
    details: { retryable: boolean; status?: number },
  ) {
    super(`The provider call for ${task.id} v${task.version} failed${statusSuffix(details.status)}`)
    this.retryable = details.retryable
    if (details.status !== undefined) this.status = details.status
  }
}

export class AiAbortedError extends Error {
  override readonly name = 'AiAbortedError'
  constructor(readonly task: AiTask) {
    super(`The call for ${task.id} v${task.version} was aborted`)
  }
}

export class AiConfigError extends Error {
  override readonly name = 'AiConfigError'
  constructor(
    readonly task: AiTask,
    reason: string,
  ) {
    super(`The call for ${task.id} v${task.version} cannot run: ${reason}`)
  }
}
