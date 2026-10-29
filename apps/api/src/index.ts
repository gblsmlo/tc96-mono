import { createApiApp } from './app'
import { createDb } from './db/client'
import { env } from './env'

/**
 * The composition root: the only place that reads the env and opens the database. Everything
 * below receives `db` as an argument.
 */
const app = createApiApp({ db: createDb(env.DATABASE_URL) }).listen(env.PORT)

console.log(`api on http://${app.server?.hostname}:${app.server?.port}`)
