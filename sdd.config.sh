# Commands the SDD harness runs. Empty means the step or gate type does not exist here.
SDD_TRUNK="main"
SDD_WORKTREES="../.worktrees"
SDD_INSTALL="bun install"
# Needs Postgres from `docker compose up -d db`; DATABASE_URL comes from the resolved env file and wins over the package's .env.
SDD_MIGRATE="bun run db:migrate"
SDD_ENV_FILE=".env.sdd"
SDD_PORT_BASE=3100
SDD_DB_PREFIX="tc96_dev"
SDD_DATABASE_URL_TEMPLATE="postgres://postgres:postgres@localhost:5432/{db}"
SDD_DB_CREATE="bun -e 'const sql = new Bun.SQL(\"postgres://postgres:postgres@localhost:5432/postgres\"); await sql.unsafe(\`CREATE DATABASE \"\${process.env.DB_NAME}\"\`).catch(() => {}); await sql.close()'"
# G1 and G2, as in `bun run check`.
SDD_GATE_STATIC="bun run lint && bun x vp check && bun run typecheck"
SDD_GATE_UNIT="bun run test"
SDD_GATE_CONTRACT=""
# The PGlite integration tests run under SDD_GATE_UNIT; this adds what only the production driver shows.
SDD_GATE_INTEGRATION="bun run test:pg"
# Component tests run under `bun test` with the admin's DOM preload (ADR-0008).
SDD_GATE_COMPONENT="bun run --filter '@tc96/admin' test"
SDD_GATE_E2E="bun run test:e2e"
# Headless runs ignore .claude/settings.json in an untrusted workspace, so the allowlist travels on the command line.
SDD_AGENT="claude -p --model sonnet --permission-mode acceptEdits --allowedTools 'Bash(bun:*)' 'Bash(bunx:*)' 'Bash(rtk:*)' 'Bash(git add:*)' 'Bash(git commit:*)' 'Bash(git status:*)' 'Bash(git diff:*)' 'Bash(git log:*)' 'Bash(git show:*)'"
SDD_AGENT_RESUME="claude -p --continue --model sonnet --permission-mode acceptEdits --allowedTools 'Bash(bun:*)' 'Bash(bunx:*)' 'Bash(rtk:*)' 'Bash(git add:*)' 'Bash(git commit:*)' 'Bash(git status:*)' 'Bash(git diff:*)' 'Bash(git log:*)' 'Bash(git show:*)'"
