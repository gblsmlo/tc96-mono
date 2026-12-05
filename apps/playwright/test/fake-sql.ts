import type { SQL } from 'bun'

type FakeOptions = {
  /** What the server answers to `current_database()`. */
  database?: string
  /** A statement passed to `unsafe` that throws, by its first word (`drop`, `create`). */
  failing?: string
}

/**
 * A Bun SQL client with no server: answers `current_database()` with `database` and records every statement, tagged
 * or `unsafe`, in order, plus whether it was closed. Enough to prove a destructive statement never ran.
 */
export const fakeSql = ({ database = 'tc96_e2e', failing }: FakeOptions = {}) => {
  const statements: string[] = []
  const state = { closed: false }
  const tagged = (strings: TemplateStringsArray) => {
    statements.push(strings.join('?'))
    return Promise.resolve([{ name: database }])
  }
  const client = Object.assign(tagged, {
    unsafe: (statement: string) => {
      statements.push(statement)
      if (failing && statement.startsWith(failing)) return Promise.reject(new Error(`${failing} failed`))
      return Promise.resolve([])
    },
    close: () => {
      state.closed = true
      return Promise.resolve()
    },
  })
  return { client: client as unknown as SQL, statements, state }
}
