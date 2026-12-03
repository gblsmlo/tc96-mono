# Review focus: backend

Read the dependency rules of `AGENTS.md` ("Kinds and where new code goes") and `docs/ARCHITECTURE.md` first; a crossed boundary can make the findings inside it moot, so check it before anything else.

- Boundaries: a domain package imports only its contract; infra imports a domain only with `import type`; an app imports another app only with `import type`; nothing imports a runner.
- Domain: rules are pure functions in `src/rules.ts`; use-cases take the port as their first argument (ADR-0011) and never open a transaction or reach the database themselves.
- Stores and SQL: writes scoped by `where` and by the organization of the tenant; no query per item of a list; no SQL built from input; transactions only in the store or the composition root; a schema change ships its generated migration.
- Routes (Elysia): every status the route can return is declared and returned through `status(...)`; errors use the repository's Problem Details shape; the input schema is as narrow as the contract; access is checked before the use-case runs.
- Tests: a new rule or route has a test that would fail if the rule were false (`docs/TESTING.md`).
