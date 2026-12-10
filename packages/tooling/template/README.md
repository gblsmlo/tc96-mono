# @tc96/template

The runner of the template's quick start (kind `runner`, private; item 9 of TPL-01).

```sh
bun run template:init <scope> [--skip-db]          # bun packages/tooling/template/src/cli.ts init <scope>
bun run env:copy                                   # bun packages/tooling/template/src/cli.ts env
bun run template:check [--changelog <path or url>] # bun packages/tooling/template/src/cli.ts check
```

`init <scope>` (`acme` or `@acme`), in this order, printing what each step did:

1. validates the scope against `^@[a-z0-9][a-z0-9._-]*$`;
2. renames `@tc96/` to `<scope>/` in every text file outside the exceptions (git's files in a git checkout; otherwise a walk that skips `node_modules`, the outputs and `.claude`; never a binary file) (`.specs/**`, `CHANGELOG.md`, `.tc96-template.json`, `bun.lock`, and this runner's `src/`, `test/` and README, which name the template's scope on purpose). A second run with the same scope skips it; a tree whose workspaces are, even partly, in another scope exits 1 before any write. The scope follows the npm rule and is never an upstream library's (`@types`, `@tanstack`, `@astrojs`, … and every scope a dependency names). The database, its user and the compose names are not renamed;
3. runs `bun install` (it rewrites `bun.lock`, which records the workspace names the rename changed) and `bun run lint:generate` (the generated `[lint]` region of `bunfig.toml` sorts the workspace names, so the new scope can change its order);
4. copies each `.env.example` of the api, the admin, the web and the database to `.env`, never over an existing one; the new files are readable by the owner only, and the api's `BETTER_AUTH_SECRET` is generated (never printed) when its example leaves it out, empty, or holds a public placeholder (`dev-only-secret-change-me…`, `compose-only-secret-change-me…`);
5. `docker compose up -d --wait db` (it returns once the `db` healthcheck, `pg_isready`, passes), then `bun run db:migrate`. With `--skip-db` it skips this step.

A failing step (`install`, `lint:generate`, `up`, `migrate`) stops `init` with exit 1, names the step and lists only what is still to run; a command that cannot start (not installed) counts as exit 127. Running `init` again with the same scope also finishes the job.

`env` (`bun run env:copy`) copies every `.env.example` in the tree to the `.env` beside it, including the playwright runner, which `init` does not prepare. It never overwrites an existing `.env`, writes the new files readable by the owner only, and applies the same `BETTER_AUTH_SECRET` rule to `apps/api`. It does not enter `node_modules`, `.git`, build output or `.claude`. No argument; an extra one exits 1.

`check` reads `.tc96-template.json` (`{ "source": "<owner>/<repo>", "version": "<semver>" }`), then the template's `CHANGELOG.md` from `--changelog`, `TC96_TEMPLATE_CHANGELOG` or the source's `main` on GitHub, and exits 0 when the project is on the newest version, 1 when it is behind (listing the newer entries), 2 when the version file or the changelog cannot be read. It is not part of `bun run check`: a template release must not break every project's gate.

The tests drive both commands on temporary repositories, with the commands (`bun install`, docker, the migrations) and the changelog reader injected.
