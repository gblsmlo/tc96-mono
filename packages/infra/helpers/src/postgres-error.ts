// Drizzle wraps the driver error in `cause`; PGlite and postgres.js put the SQLSTATE in `code`, Bun SQL
// in `errno`.
export function hasSqlState(error: unknown, sqlState: string): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    const { code, errno } = current as { code?: unknown; errno?: unknown }
    if (code === sqlState || errno === sqlState) return true
  }
  return false
}

// PGlite and Bun SQL name the violated constraint or unique index in `constraint`, postgres.js in `constraint_name`.
export function violatedConstraint(error: unknown): string | undefined {
  for (let current = error; current instanceof Error; current = current.cause) {
    const { constraint, constraint_name } = current as { constraint?: unknown; constraint_name?: unknown }
    if (typeof constraint === 'string') return constraint
    if (typeof constraint_name === 'string') return constraint_name
  }
  return undefined
}

export const UNIQUE_VIOLATION = '23505'
export const CHECK_VIOLATION = '23514'
export const FOREIGN_KEY_VIOLATION = '23503'
