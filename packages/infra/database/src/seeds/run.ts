import { createEnv, databaseEnv, nodeEnv } from '@tc96/env'
import { reset } from 'drizzle-seed'
import { createDb } from '../clients/postgres'
import * as schema from '../schemas'
import { seedAgenda } from './agenda'
import { seedLinks } from './links'
import { seedNotes } from './notes'
import { seedTags } from './tags'
import { seedDocuments } from './documents'
import { seedSavedViews } from './savedViews'
import { SEED_PASSWORD, seedUsers } from './users'
import { seedTasks } from './tasks'
import { seedWorkspace } from './workspaces'

// Empties every table, then seeds. NODE_ENV defaults to production, so an unset shell is refused.
const env = createEnv({ ...databaseEnv, ...nodeEnv })
if (env.NODE_ENV === 'production') throw new Error('db:seed empties the database: set NODE_ENV=development to run it.')

const db = createDb(env.DATABASE_URL)
await reset(db, schema)
await seedUsers(db)
const workspace = await seedWorkspace(db)
await seedAgenda(db, workspace)
await seedNotes(db, workspace)
await seedTags(db, workspace.organizationId)
await seedTasks(db, workspace)
await seedDocuments(db)
await seedLinks(db, workspace)
await seedSavedViews(db, workspace)
await db.$client.close()
console.log(`seed applied: every user signs in with its email and the password ${SEED_PASSWORD}`)
