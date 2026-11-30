# @tc96/affected-tests

Roda só os testes dos workspaces que uma mudança toca, dos que dependem deles e dos que leem a mudança (kind `runner`, privado).

```sh
bun run test:affected                       # compara com main
bun run test:affected --base origin/main    # outra base
bun run test:affected --dry-run             # mostra o comando e não roda
```

## O que ele faz

1. Lista a mudança: `git diff <base>...HEAD`, as edições ainda sem commit e os arquivos novos que o git não ignora.
2. Liga cada arquivo ao workspace que o contém (o de pasta mais funda). Para os arquivos da raiz:
   - `README.md`, `AGENTS.md`, `.specs/` e `docs/` não selecionam nada, porque nenhum teste os lê (`DOCUMENTS`);
   - `CHANGELOG.md` e `.tc96-template.json` selecionam só `@tc96/template`, sem os dependentes, porque o teste dele os lê (`ROOT_READERS`);
   - qualquer outro (`bun.lock`, `bunfig.toml`, `package.json`, `.github/`, `docker-compose.yml`) seleciona todos, porque nada o liga a um só.
3. Quando algum workspace muda, entram também, sem os dependentes, os que leem os arquivos de todos os outros sem depender deles (`REPOSITORY_WIDE`): `@tc96/boundaries`, `@tc96/package-checks`, `@tc96/auth-schemas` (a fonte única dos papéis), `@tc96/api` (a varredura do `emailVerified`) e este runner.
4. Roda `bun run --parallel --no-exit-on-error --filter '...<tocado>' --filter <leitor> test`. O `...` traz os dependentes; um leitor roda sem os dele. Com `...`, os dependentes de `@tc96/auth-schemas` e de `@tc96/package-checks` (api, web, e2e e os `auth-*`) entrariam em qualquer mudança.

Um teste que monta o caminho da raiz do repositório a partir de `import.meta.dir` precisa estar num workspace de `REPOSITORY_WIDE` ou de `ROOT_READERS`: `test/select.test.ts` falha e nomeia o workspace quando não está.

Saída: a do comando de teste; 0 quando nada mudou; 1 para um argumento errado; 2 quando o git não lista a mudança (uma base que não existe).

## Por que assim

Medido no tc96-mono em 2026-11-29 (Bun 1.4.4-canary.1):

- `--no-exit-on-error`: sem ele, o primeiro workspace que falha cancela os outros. Num defeito em `@tc96/tasks`, só 4 das 8 falhas apareceram.
- Nunca `bun test --changed` dentro dos workspaces: o grafo dele não segue um import de outro workspace pelo nome. No mesmo defeito, `@tc96/database` e `@tc96/api` responderam `no test files are affected` e passaram.
- Sem Turborepo: o `turbo run test --affected` escolheu os mesmos 8 workspaces no mesmo tempo (cerca de 12 s), não selecionou nada para uma mudança em `bunfig.toml`, e na raiz quebraria o B16.

## Limites

- Não é o gate. `bun run check` roda todos os testes, e o CI roda o `check`.
- A detecção de testes que leem a raiz olha só `resolve(...)` e `join(...)` a partir de `import.meta.dir` com trechos entre aspas simples. Um caminho montado de outro jeito escapa dela.
- Um arquivo de configuração da raiz roda tudo, mesmo quando a mudança não afeta teste nenhum.
- Não roda o `typecheck` nem o Playwright (`bun run test:e2e`).
