import { createEnv, databaseEnv, serverEnv, traceEnv } from '@tc96/env'

/**
 * Validated once at boot: a missing or malformed DATABASE_URL fails here, not on the first query.
 */
export const env = createEnv({ ...databaseEnv, ...serverEnv, ...traceEnv })
