# 0012. A suíte de navegador mora em `apps/playwright`

- **Status:** Accepted (dono, 2026-12-05). Decidido pelo dono do repositório.
- **Date:** 2026-12-05
- **Origin:** pedido do dono em 2026-12-05, ao planejar os testes de guard e redirect do admin ("crie um app/playwright para ter os testes"). Entre usar `packages/tooling/e2e` como estava e mover a suíte, o dono escolheu mover.
- **Supersedes:** none. Estende a ADR-0006 (kinds e tooling): um `runner` deixa de morar só em `packages/tooling/*`.

## Context

- A suíte Playwright era `@tc96/e2e`, em `packages/tooling/e2e`, de kind `runner`. Ela sobe a api, o admin e a web nas portas 3200, 3201 e 3202, sobre o banco `tc96_e2e`, e roda com `bun run test:e2e`, fora do `bun run check`.
- O `AGENTS.md` definia `apps/` como os processos que vão para deploy (kind `app`) e `packages/tooling/*` como o lugar de todo `runner`.
- O `@tc96/boundaries` não liga a pasta ao kind: ele lê o `tc96.kind` do manifesto. Os testes que nomeiam caminhos são `packages/tooling/package-checks/test/manifest.test.ts` (o kind de cada workspace) e a allowlist de `packages/auth/schemas/test/access-single-source.test.ts`.
- Os testes de guard, redirect e permissão do admin vão crescer nessa suíte, com a jornada de cada app.

## Decision

- A suíte de navegador mora em `apps/playwright`, com o nome `@tc96/playwright`. O kind continua `runner`: ninguém a importa nem depende dela (B8), e ela pode importar o que um runner importa.
- `apps/` passa a guardar o que roda: os apps de deploy (kind `app`) e a suíte que os dirige de fora. Ela é a única exceção. Um runner novo continua em `packages/tooling/<name>`.
- `bun run test:e2e` e `bun run test:e2e:install` filtram `@tc96/playwright`. O `test/` da suíte, que prova a própria fiação sem navegador, passa a rodar em `bun run test`, porque `test:tooling` cobre só `packages/tooling/*`.
- Os specs ficam em `src/e2e/<capacidade>/`, com a mesma pasta de capacidade dos apps (`auth`, `users`, `tasks`), e `smoke/` guarda a lista curta.

## Alternatives

- **Deixar em `packages/tooling/e2e`:** perdeu porque o dono quer a suíte ao lado dos apps que ela dirige. As regras não exigiam a mudança.
- **Mudar o kind para `app`:** perdeu porque a suíte não vai para deploy. Um `app` pode ser alvo de `import type` de outro app, e a suíte nunca é.
- **Um segundo workspace Playwright ao lado do antigo:** perdeu porque duplicaria a configuração, as fixtures, o banco e as portas.

## Consequences

- O caminho muda no CI (`.github/workflows/e2e.yml`, nos artefatos), no `README.md`, no `AGENTS.md`, no `docs/TESTING.md`, no `.specs/TEMPLATE.md` e no README da suíte. O `bunfig.toml [lint]` é regenerado com o nome novo.
- O `.env` da suíte passa a ser `apps/playwright/.env`. Quem tinha `packages/tooling/e2e/.env` copia o arquivo para o caminho novo.
- As specs antigas em `.specs/features/` continuam citando `packages/tooling/e2e`: elas registram o que valia quando foram escritas.
- Ação num projeto nascido do template: `git mv packages/tooling/e2e apps/playwright`, trocar `@tc96/e2e` por `@tc96/playwright` no manifesto e nos scripts da raiz, corrigir os caminhos até a raiz do repositório em `src/global-setup.ts` e `src/web-servers.ts` (um nível a menos), e depois rodar `bun install` e `bun run lint:generate`.

## Open questions

- Nenhuma. A mudança entrou na versão 3.0.0 do `CHANGELOG.md`.
