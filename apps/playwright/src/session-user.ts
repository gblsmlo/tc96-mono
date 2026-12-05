import { join } from 'node:path'

/** The storage state the `setup` project writes and the `chromium` project starts from (`.auth/` is gitignored). */
export const SESSION_FILE = join(import.meta.dirname, '..', '.auth', 'user.json')

/**
 * The user behind the saved session. Fixed, not unique: the setup removes it before signing it up and the teardown
 * removes it at the end, so `--repeat-each` and a run that died halfway both start clean.
 */
export const sessionUser = {
  name: 'Sessão E2E',
  email: 'e2e+session@example.com',
  password: 'e2e-session-password-123',
} as const
