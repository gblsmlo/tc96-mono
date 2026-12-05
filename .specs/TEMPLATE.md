---
title: tc96-mono como template de partida (no lugar do tc96-core como SSOT), com o Bun como runtime e toolkit
status: Accepted (dono, na conversa de 2026-11-14; ADR-0007 e ADR-0008 aceitas)
date: 2026-11-14
owner: dono do tc96 (aprova); planejador: Claude, sob delegação de 2026-11-14
---

# tc96-mono como template de partida

O objetivo da fábrica é acelerar a criação de SaaS para validar ideias. Este documento troca o modelo "tc96-core como fonte única publicada no npm" pelo modelo "tc96-mono como template que o projeto novo copia e passa a possuir", e põe o Bun como runtime e toolkit do template. É o mapa que o time de agents segue nas ondas abaixo.

Rótulos: **Fato** é o que foi lido no código em 2026-11-14; **Decidido** é o que o dono fechou na conversa de 2026-11-14; **Proposta** é decisão do planejador, valendo até o dono responder.

## 1. Origem dos documentos de `.specs/`

`adr/0001` a `adr/0006`, `CORE-ARCHITECTURE.md` (o antigo `.specs/ARCHITECTURE.md` do tc96-core) e `ROADMAP.md` foram importados do tc96-core em 2026-11-14 (branch `feat/core-architecture`, commit `bed02db`). Os caminhos citados neles são relativos ao tc96-core. As features CORE-01 a CORE-04 foram copiadas para `.specs/history/tc96-core/features/`, porque o tc96-core será apagado. A partir daqui, o `.specs/` do tc96-mono é a casa das decisões da fábrica.

## 2. Por que template (Decidido)

- A maioria das ideias morre, e divergência num projeto morto não custa nada. As que vingam divergem de qualquer jeito (o lemind já divergiu do auth do template).
- O SSOT ainda não tinha consumidor real (nada publicado; o tc96-mono é o próprio template; o lemind não adotou) e já custava sete pacotes em lockstep, pack tests, tarballs vendorizados, `overrides`, escopo npm e token.
- O código sensível é o Better Auth, que chega como dependência npm em qualquer modelo; o wrapper do tc96 é fino.
- Com agents, portar uma melhoria entre cópias ficou barato.
- O número de produtos vivos daqui a 12 meses é desconhecido, então vale a opção mais barata de reverter, com um gatilho explícito para voltar (seção 6).

## 3. O que muda (Decidido)

| Item | No template |
| --- | --- |
| Família auth (`schemas`, `config`, `api`, `actions`, `hooks`, `forms`) | Entra como fonte em `packages/auth/*`, com os nomes `@tc96/auth-<responsabilidade>`, exportando `./src/*.ts` como os outros pacotes internos (`packages/core/users/package.json`), sem build e sem `dist/` |
| Tabelas de auth | Viram tabelas concretas em `@tc96/database/src/schemas/auth.ts`; acaba a fábrica `authSchema({ users })` (substitui a ADR-0002). Some a exceção "infra importa um pacote de auth" |
| `@tc96/auth-schemas` | Fica só com os validadores (o contrato que a api e os formulários compartilham) |
| Fachada `@tc96/core-server` | Sai (substitui a ADR-0005); a api importa `@tc96/auth-config` e `@tc96/auth-api` direto |
| `@tc96/boundaries`, leitor de manifesto, `checkEntries`, `@tc96/test-kit` | Entram em `packages/tooling/*` |
| `@tc96/release`, `publish.yml`, `checkPackedTarball`, lockstep, `@tc96/consumer-check`, `@tc96/core-auth-testing`, `vendor/tc96-core`, `overrides` | Saem; ficam no histórico do tc96-core. Os testes de `config` e `api` usam o banco de teste do `@tc96/database` |
| tc96-core | Apagado pelo dono (decidido em 2026-11-14). O que importava dele está aqui: as ADRs 0001 a 0006, `CORE-ARCHITECTURE.md`, `ROADMAP.md` e as features CORE-01 a CORE-04 em `.specs/history/tc96-core/` |
| lemind | Não muda (fica com a cópia dele) |
| Base da absorção | A pilha atual do tc96-mono: `feat/core-auth-adoption` → `feat/core-auth-web` → `feat/core-umbrella-adoption` → `feat/template` |

## 4. Bun como runtime e toolkit (Decidido)

- **Runtime:** Bun em tudo o que roda: api (`bun --watch`, `bun build --target bun`), testes, scripts e runners, seeds e migrations.
- **Toolkit:** `bun fmt` (formato, configurado em `bunfig.toml [fmt]`), `bun test` (testes), `bun run --filter` (tarefas do monorepo), `bun build` (bundle da api), `bun install` (dependências com versões exatas: a de terceiros declarada por dois ou mais workspaces, peers incluídos, vem do `catalog` da raiz como `catalog:`, e a de um workspace só fica no `package.json` dele; ADR-0010, provada pela B16 do `@tc96/boundaries`), `tsc --noEmit` por workspace (tipos; `bun run typecheck`).
- **Lint:** as regras que importam viram testes (`@tc96/boundaries`, `checkEntries`), como na ADR-0004; o `bunfig.toml [lint]` gerado fica preparado para o `bun lint` estável.
- **Vite+ sai** (`vite-plus`, `vp lint`, `vp check`, o alias do `vite` para `@voidzero-dev/vite-plus-core` no `catalog`, o `vite.config.ts` da raiz).
- **Vite fica só como bundler interno de framework:** o admin (TanStack Start com nitro) e a web (Astro) dependem do Vite para dev e build. Eles usam o `vite` original (não o fork do Vite+), chamado pelo CLI do próprio framework ou por `vite`, e rodam sob o Bun. A api não usa Vite.
- **Custo aceito:** o `vp lint` (oxlint com regras type-aware) cobria qualidade de código geral além das fronteiras. Sem ele, ficam o `tsc` estrito, as regras como teste e o `bun lint` quando chegar ao estável.

## 5. Taxonomia unificada do template (Decidido)

Os nomes de camada do tc96-mono ficam; da ADR-0006 fica o que não colide. O kind `core` da ADR-0006 passa a se chamar `contract`, para não colidir com a pasta `packages/core` (domínio).

| Kind | Onde | Exemplo | Pode importar |
| --- | --- | --- | --- |
| `app` | `apps/*` | api, web, admin | tudo, menos outro app (entre apps, só `import type`) |
| `domain` | `packages/core/*` | `@tc96/users`, `@tc96/tasks` | só `contract` (ADR-0011: declara as portas, nunca importa a infra) |
| `infra` | `packages/infra/*` | database, env, observability | outro `infra` abaixo; `domain` só como tipo (`import type`, em `devDependencies`), para implementar as portas, e o teste da infra pode compor o domínio; nunca `contract`, `sdk`, `client`, `ui` |
| `contract` | isomórfico, compartilhado | `@tc96/auth-schemas` (validadores) | só bibliotecas isomórficas (`zod`) |
| `sdk` | roda no processo da api | `@tc96/auth-config`, `@tc96/auth-api` | `contract`, `sdk` abaixo na família; `infra` só como tipo (`import type`, em `devDependencies`), e o teste de um `sdk` pode montar o `infra` que injeta |
| `client` | fala com a api por HTTP | `@tc96/auth-actions` (`.` navegador, `./server` BFF), `-hooks`, `-forms` | `contract`, `client` abaixo na família |
| `ui` | `packages/ui`, `packages/utils` | `@tc96/ui` (browser), `@tc96/utils` (isomorphic) | outro `ui` abaixo; só `app` importa um `ui` |
| `runner` | `packages/tooling/*`, processo próprio; a suíte de navegador em `apps/playwright` (ADR-0012) | `@tc96/boundaries`, `@tc96/playwright` | tudo; ninguém o importa |
| `kit` | `packages/tooling/*`, `packages/config` | `@tc96/test-kit`, `@tc96/config` | `contract`, `kit`; só em `devDependencies` de quem não é tooling |

Continuam valendo da ADR-0006: o manifesto `tc96` em todo `package.json` (com `family`, `kind`, `forbidden` e `platform` por entrada, este obrigatório em `contract`, `sdk` e `client`; o `@tc96/ui` fica sem `platform` porque os `exports` dele são curingas), as arestas como as dependências declaradas e acíclicas, `sdk` e `client` nunca se importam, nada de import entre famílias de domínio (a composição é no app, por injeção), e a plataforma por entrada (`isomorphic`, `browser`, `server`). A direção do template fica `app → domain/sdk/client → contract`, com a infra apontando para o domínio (ADR-0011): `infra ⇢ domain` só por tipo, e o app compõe os dois.

## 6. Gatilho para voltar ao SSOT (Decidido)

Dois ou mais produtos em produção pagando a mesma correção duas vezes num trimestre, ou uma correção de segurança aplicada à mão em mais de um repositório. Aí extrai-se só a família que doeu, de volta para um pacote publicado. As fronteiras da seção 5 deixam essa extração mecânica.

## 7. Ondas (Proposta de ordem)

| Onda | Entrega | Pronto quando |
| --- | --- | --- |
| 0 · Decisão | ADR-0007 (template no lugar do SSOT: substitui 0001, 0002 e 0005, refina 0003 e 0006) e ADR-0008 (Bun como runtime e toolkit do template: estende a 0004 ao template e tira o Vite+); spec e tarefas da TPL-01 | dono aceita |
| 1 · Absorção | os seis pacotes entram como fonte em `packages/auth/*` (`@tc96/auth-*`); api e web passam a usá-los; saem `vendor/`, os `overrides` e a fachada; entram a T48 (`hooks` sem `schemas` não usado) e a T49 (`authClientEnv` fora do sdk) da CORE-04 | `bun run check` verde sem `vendor/` |
| 2 · Tabelas | tabelas de auth concretas em `@tc96/database`; `schemas` só com validadores | `db:generate` responde "No schema changes" |
| 3 · Toolkit Bun e fronteiras | Vite+ sai; `bun fmt` e `bun test`; `@tc96/boundaries`, leitor de manifesto, `checkEntries` e `@tc96/test-kit` em `packages/tooling/*`; manifestos com a taxonomia da seção 5; as regras do `vite.config.ts` da raiz viram regras do runner; admin e web no `vite` original | uma violação de cada regra faz o gate falhar; admin e web constroem e sobem |
| 4 · Partida rápida | repositório template no GitHub; um comando de inicialização (renomeia `@tc96` para o escopo do projeto, prepara os `.env`, sobe o banco e roda as migrations); CHANGELOG do template; cada projeto guarda a versão de que nasceu; check de drift (como o `parttens:check`) | um SaaS novo autenticando por e-mail em menos de uma hora |
| 5 · Fechamento | `AGENTS.md` e README do tc96-mono; README de arquivo no tc96-core (depois apagado pelo dono) | teste de mesa com um agent novo |

## 8. Alternativa descartada

Diluir o auth nas camadas do app (formulários em `apps/web/features`, `createAuth` na composição da api): o mais simples para um produto isolado, mas refaz a CORE-03, perde o caminho de volta da seção 6 e espalha o domínio "do banco ao formulário".
