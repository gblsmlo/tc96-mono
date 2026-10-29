import { z } from 'zod'

// One error format for the whole service: RFC 9457 Problem Details — HTTP-SPEC-02, HTTP-SPEC-08.
export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
})

export type Problem = z.infer<typeof problemSchema>

export const PROBLEM_CONTENT_TYPE = 'application/problem+json'

export const problem = (status: number, title: string, extra: Pick<Problem, 'detail' | 'errors'> = {}): Problem => ({
  type: 'about:blank',
  title,
  status,
  ...extra,
})
