// Runs before the browser suite, under Bun: creates the E2E database if it is missing, applies the migrations and
// seeds it (the seed empties every table first, so each run starts from the same baseline). Needs Postgres from
// `docker compose up -d db`.
import { ADMIN_DATABASE_URL, DATABASE_NAME, DATABASE_URL } from './env'

const admin = new Bun.SQL(ADMIN_DATABASE_URL)
const [existing] = await admin`select 1 from pg_database where datname = ${DATABASE_NAME}`
if (!existing) await admin.unsafe(`create database "${DATABASE_NAME}"`)
await admin.close()

const run = async (cwd: string, ...command: string[]) => {
  const proc = Bun.spawn(command, {
    cwd,
    env: { ...process.env, DATABASE_URL, NODE_ENV: 'development' },
    stdout: 'inherit',
    stderr: 'inherit',
  })
  if ((await proc.exited) !== 0) throw new Error(`e2e prepare failed: ${command.join(' ')}`)
}

const database = new URL('../packages/infra/database', import.meta.url).pathname
await run(database, 'bun', 'run', 'db:migrate')
await run(database, 'bun', 'run', 'db:seed')
