import { z } from 'zod'

// What more than one core package needs and none of them owns.

// A Plate document: a list of elements whose children are elements or text leaves. Extra keys (marks,
// element props) pass through, since the editor decides them.
type PlateNode = { [key: string]: unknown } & ({ text: string } | { type: string; children: PlateNode[] })

const plateNode: z.ZodType<PlateNode> = z.lazy(() =>
  z.union([z.looseObject({ text: z.string() }), z.looseObject({ type: z.string(), children: z.array(plateNode) })]),
) as z.ZodType<PlateNode>

export const richTextSchema = z.array(plateNode)
export type RichText = z.infer<typeof richTextSchema>

// A point in time, from a Date or an ISO 8601 string with an offset (what JSON carries).
export const instantSchema = z.union([z.date(), z.iso.datetime({ offset: true }).transform((value) => new Date(value))])

// The SQLSTATEs a repository maps to an expected outcome.
export type SqlState = '23505' | '23503' | '23514'

// Whether a database error is the given SQLSTATE. PGlite and node drivers put it in `code`, Bun SQL in `errno`,
// and Drizzle wraps the driver's error as `cause`.
export function isSqlState(error: unknown, code: SqlState): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 5 && typeof current === 'object' && current !== null; depth++) {
    const { code: c, errno, cause } = current as { code?: unknown; errno?: unknown; cause?: unknown }
    if (c === code || errno === code) return true
    current = cause
  }
  return false
}
