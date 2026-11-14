# 0007. O tc96-mono vira o template de partida que cada SaaS copia e possui, no lugar do tc96-core publicado como fonte única

- **Status:** Proposed
- **Date:** 2026-11-14
- **Origin:** `.specs/TEMPLATE.md` (seções 2, 3, 5, 6 e 8), conversa do dono de 2026-11-14
- **Supersedes:** ADR-0001, ADR-0002, ADR-0005

## Context

O tc96-core foi desenhado como fonte única publicada no npm (ADR-0001), com as tabelas de auth expostas como fábrica (ADR-0002) e com uma fachada `@tc96/core-server` (ADR-0005). Esse modelo não tem consumidor real: nada foi publicado, o tc96-mono é o próprio template e o lemind não adotou. Mesmo assim já custa sete pacotes em lockstep, pack tests, tarballs vendorizados em `vendor/tc96-core`, `overrides`, escopo npm e token.

Três forças decidem a troca:

- A maioria das ideias morre, e divergência num projeto morto não custa nada. As que vingam divergem de qualquer jeito: o lemind já divergiu do auth do template (ADR-0001).
- O código sensível é o Better Auth, que chega como dependência npm em qualquer modelo; o wrapper do tc96 é fino.
- Com agents, portar uma melhoria entre cópias ficou barato. O número de produtos vivos em 12 meses é desconhecido, então vale a opção mais barata de reverter, com um gatilho explícito para voltar.

Esta ADR refina duas decisões sem substituí-las. A família auth (ADR-0003) fica, dividida por responsabilidade; o argumento de peers por pacote deixa de valer, porque os pacotes não são mais publicados separadamente. A taxonomia de kinds (ADR-0006) muda, como descrito abaixo; o manifesto `tc96`, as fronteiras e a plataforma por entrada da ADR-0006 continuam. O runner de release e os pack checks da ADR-0006 saem junto com a publicação. O toolkit Bun e a saída do Vite+ ficam fora desta ADR.

## Decision

Vamos usar o tc96-mono como template de partida: cada SaaS novo copia o repositório e passa a possuí-lo. O tc96-core deixa de ser fonte única publicada no npm, é arquivado com README apontando para o tc96-mono, e o lemind mantém a cópia dele.

Dentro do template:

- a família auth entra como fonte em `packages/auth/*`, nos pacotes `@tc96/auth-<responsabilidade>` (`schemas`, `config`, `api`, `actions`, `hooks`, `forms`), exportando `./src/*.ts` como os demais pacotes internos, sem build e sem `dist/`;
- as tabelas de auth viram tabelas concretas em `@tc96/database/src/schemas/auth.ts`, e a fábrica `authSchema({ users })` da ADR-0002 sai;
- `@tc96/auth-schemas` fica só com os validadores, o contrato que a api e os formulários compartilham;
- a fachada `@tc96/core-server` sai, e a api importa `@tc96/auth-config` e `@tc96/auth-api` direto;
- o runner de fronteiras, o leitor de manifesto, `checkEntries` e o `@tc96/test-kit` ficam em `packages/tooling/*`.

A taxonomia do template refina a ADR-0006. O kind `core` passa a se chamar `contract`, para não colidir com a pasta `packages/core`, que é domínio; entram os kinds `app`, `domain` e `infra`.

| Kind | Onde (exemplo) | Pode importar |
| --- | --- | --- |
| `app` | `apps/*` (api, web, admin) | tudo, menos outro app (entre apps, só `import type`) |
| `domain` | `packages/core/*` (`@tc96/users`) | `infra`, `contract` |
| `infra` | `packages/infra/*` (database, env, observability) | outro `infra` abaixo; nunca `domain`, `contract`, `sdk`, `client`, `ui` |
| `contract` | isomórfico (`@tc96/auth-schemas`) | só bibliotecas isomórficas (`zod`) |
| `sdk` | roda no processo da api (`@tc96/auth-config`, `@tc96/auth-api`) | `contract`, `sdk` abaixo na família; `infra` só como tipo (`import type`, em `devDependencies`), e o teste de um `sdk` pode montar o `infra` que injeta |
| `client` | fala com a api por HTTP (`@tc96/auth-actions`, `-hooks`, `-forms`) | `contract`, `client` abaixo na família |
| `ui` | `packages/ui`, `packages/utils` (`@tc96/ui` browser, `@tc96/utils` isomorphic) | outro `ui` abaixo; só `app` importa um `ui` |
| `runner` | `packages/tooling/*` (`@tc96/boundaries`) | tudo; ninguém o importa |
| `kit` | `packages/tooling/*`, `packages/config` (`@tc96/test-kit`, `@tc96/config`) | `contract`, `kit`; só em `devDependencies` de quem não é tooling |

A direção do template é `app → domain/sdk/client → contract/infra`. Continuam valendo da ADR-0006 o manifesto `tc96` em todo `package.json`, as arestas como dependências declaradas e acíclicas, `sdk` e `client` nunca se importando, nenhum import entre famílias de domínio (a composição é no app, por injeção) e a plataforma por entrada.

Gatilho para voltar à fonte única: dois ou mais produtos em produção pagando a mesma correção duas vezes num trimestre, ou uma correção de segurança aplicada à mão em mais de um repositório. Então extrai-se só a família que doeu para um pacote publicado, e as fronteiras tornam essa extração mecânica. Quem declara o gatilho é o dono, com base no CHANGELOG do template e no check de drift dos projetos vivos.

**Axis that decided it:** distribution

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| (a) Manter o tc96-core como fonte única publicada (ADR-0001, ADR-0002, ADR-0005) | Não tem consumidor real: nada publicado, o tc96-mono é o próprio template, o lemind não adotou. Já custa sete pacotes em lockstep, pack tests, tarballs vendorizados, `overrides`, escopo npm e token. |
| (b) Diluir o auth nas camadas do app: formulários em `apps/web/features`, `createAuth` na composição da api | É o mais simples para um produto isolado, mas refaz a CORE-03, perde o caminho de volta para a fonte única e espalha o domínio "do banco ao formulário". |
| (c) Registro com CLI que copia fonte, como o tc96-parttens | Descartado por ora: um SaaS inteiro é copiado uma vez, não bloco a bloco, então o CLI resolve um problema que este fluxo ainda não tem. |

## Consequences

- **Gains:** um projeto novo nasce de um repositório, sem release, lockstep ou `vendor/`. O projeto possui o código de auth e muda o que precisar. A tabela de auth fica no mesmo schema e nas mesmas migrations do produto, sob o drizzle-kit do projeto, o que a ADR-0002 garantia por fábrica. A divisão do auth por responsabilidade permanece, agora sem a exigência de peers por pacote.
- **Costs:**
  - uma correção ou melhoria de auth vira trabalho em cada cópia, feito à mão ou por agent; um bug achado num projeto não chega aos outros sozinho;
  - a divergência entre cópias é aceita, e o lemind segue com a cópia dele;
  - saem o runner de release, `publish.yml`, `checkPackedTarball`, o lockstep, `@tc96/consumer-check`, `@tc96/core-auth-testing`, `vendor/tc96-core` e os `overrides`; ficam no histórico do tc96-core;
  - a fachada sai, então a api importa dois pacotes de servidor da auth em vez de um (a razão de ser da ADR-0005 cai);
  - (proposed) estender uma tabela de auth passa a ser edição direta em `@tc96/database`, sem a fábrica da ADR-0002;
  - (proposed) saber de que versão do template cada projeto nasceu e se ele está em drift depende de um check que ainda não existe (o check de drift da onda 4, no modelo do `parttens:check`).
- **Verifiable invariants:**
  1. `@tc96/auth-schemas` importa só `zod`. Tipo: static, `packages/auth/schemas/test/entries.test.ts` (allowlist de imports por entrada, como na ADR-0004), rodado por `bun run test`.
  2. Nenhum `src/**` viola a direção `app → domain/sdk/client → contract/infra`, nenhum importa outra família, e todo import de pacote está declarado no manifesto `tc96`. Tipo: static, runner de fronteiras (`@tc96/boundaries`), rodado por `bun run test`.
  3. Nenhum pacote declara `@tc96/core-server`, e um import dela falha por não estar declarado. Tipo: static, o mesmo runner de fronteiras.
  4. A api importa do auth só `@tc96/auth-config` e `@tc96/auth-api`, e o login por e-mail funciona. Tipo: integração, `apps/api/test/auth.test.ts`.
  5. Depois de a tabela de auth virar concreta em `@tc96/database`, `db:generate` não gera migration para ela. Tipo: integração, `packages/infra/database/test/drift.test.ts`, com `bun test`.
  6. Nenhum pacote de auth vem de `vendor/` nem de `overrides`. Tipo: static (regra de raiz do `@tc96/boundaries`: a raiz não tem `vendor/`, e nenhuma dependência nem `override` aponta para um tarball `file:`; Proposta do planejador, 2026-11-14).

## Open questions

- [GAP: esta ADR é aceita? A decisão foi tomada pelo dono na conversa de 2026-11-14, mas o status só vira `Accepted` com a resposta explícita do dono na conversa; o escritor não aceita o próprio texto — decides: dono]

## Lacunas fechadas pelo planejador (2026-11-14)

- **Quem declara o gatilho:** o dono, com base no CHANGELOG do template e no check de drift dos projetos vivos (onda 4).
- **Prova de que nada vem de `vendor/`:** regra de raiz do `@tc96/boundaries` (invariante 6).
- **"Publicado" na ADR-0006:** no template, a regra 1 da ADR-0006 passa a valer para todo workspace que não é tooling (`kit` e `runner` só em `devDependencies` de um pacote de `app`, `domain`, `infra`, `contract`, `sdk` ou `client`), e as regras de pack e de release deixam de existir.
- **Status das ADRs substituídas:** quando o dono aceitar esta ADR, a linha de status das ADRs 0001, 0002 e 0005 passa a `Superseded by ADR-0007`.
- Aceitar esta ADR continua com o dono.
