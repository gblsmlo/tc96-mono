# @tc96/template

The runner of the template's quick start (kind `runner`, private; item 9 of TPL-01).

```sh
bun run template:init <scope> [--skip-db]          # bun packages/tooling/template/src/cli.ts init <scope>
bun run template:check [--changelog <path or url>] # bun packages/tooling/template/src/cli.ts check
```

`init <scope>` (`acme` or `@acme`), in this order, printing what each step did:

1. validates the scope against `^@[a-z0-9][a-z0-9._-]*$`;
2. renames `@tc96/` to `<scope>/` in every text file outside the exceptions (`.specs/**`, `CHANGELOG.md`, `.tc96-template.json`, `bun.lock`, and this runner's `src/`, `test/` and README, which name the template's scope on purpose). A second run with the same scope skips it; a project already started under another scope exits 1 before any write. The database, its user and the compose names are not renamed;
3. runs `bun install` (the lockfile keeps the workspace names) and `bun run lint:generate` (the generated `[lint]` region of `bunfig.toml` sorts the workspace names, so the new scope can change its order);
4. copies each `.env.example` of the api, the admin, the web and the database to `.env`, never over an existing one; the api's `BETTER_AUTH_SECRET` is generated (and never printed) when its example leaves it out or empty;
5. `docker compose up -d db`, waits until `pg_isready` answers, then `bun run db:migrate`. With `--skip-db` it skips this step; when Docker or the database fails, it exits 1 and lists the two commands to run.

`check` reads `.tc96-template.json` (`{ "source": "<owner>/<repo>", "version": "<semver>" }`), then the template's `CHANGELOG.md` from `--changelog`, `TC96_TEMPLATE_CHANGELOG` or the source's `main` on GitHub, and exits 0 when the project is on the newest version, 1 when it is behind (listing the newer entries), 2 when the version file or the changelog cannot be read. It is not part of `bun run check`: a template release must not break every project's gate.

The tests drive both commands on temporary repositories, with the commands (`bun install`, docker, the migrations) and the changelog reader injected.
