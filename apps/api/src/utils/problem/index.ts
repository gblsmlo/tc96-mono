import { z } from 'zod'

// One error format for the whole service: RFC 9457 Problem Details — HTTP-SPEC-02, HTTP-SPEC-08.
// One recorded exception: Better Auth's own `/api/auth/*` answers keep their shapes, not wrapped — the organization
// paths the api closes answer a plain-text 404, and its 400/403 are `{ message, code }` (apps/api/README.md).
// `errors[].path` is the list of keys that leads to the field (`['slug']`), as the delivery vocabulary says.
export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  errors: z.array(z.object({ path: z.array(z.string()), message: z.string() })).optional(),
})

export type Problem = z.infer<typeof problemSchema>

export const PROBLEM_CONTENT_TYPE = 'application/problem+json'

/** The `type` of a problem that carries a code a client branches on (`slug-taken`, `last-owner`, `forbidden`). */
export const problemType = (code: string) => `urn:tc96:problem:${code}`

export const problem = (
  status: number,
  title: string,
  extra: Pick<Problem, 'detail' | 'errors'> & { code?: string } = {},
): Problem => {
  const { code, ...rest } = extra
  return { type: code ? problemType(code) : 'about:blank', title, status, ...rest }
}

/**
 * A validation issue's path as a list of keys: Zod gives an array, TypeBox a JSON pointer (`/slug`), and Elysia hands
 * a Standard Schema issue's nested path as one dotted string (`target.id`). Never the input itself.
 */
export const issuePath = (path: unknown): string[] => {
  if (Array.isArray(path)) return path.map((key) => String(key))
  if (typeof path === 'string') return path.split(/[/.]/).filter(Boolean)
  return []
}
