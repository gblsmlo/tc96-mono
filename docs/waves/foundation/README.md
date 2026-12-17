# Roteiro da fase Foundation

Objetivo da fase: a baseline de [../../product/vision.md](../../product/vision.md), dentro dos orçamentos, passando na auditoria, com o primeiro projeto criado pela skill `project-init`.

## Histórico

O que já foi entregue antes de as waves existirem. A fonte de cada linha é o [`CHANGELOG.md`](../../../CHANGELOG.md), na versão indicada; uma linha sem versão vem do `git log` da `main`. Nenhuma tem spec retroativa.

| Quando | Versão | O que entrou | Decisão |
| --- | --- | --- | --- |
| 2026-11-02 | — | Isolamento por tenant no banco, com RLS (pull request #31) | — |
| 2026-11-14 | 0.1.0 | Nascimento do template: a família de auth como código-fonte em `packages/auth/*`, as tabelas de auth no `@tc96/database`, o Bun como runtime e toolkit, o manifesto `tc96`, `template:init` e `template:check` | ADR 0007, 0008 |
| 2026-11-14 | 0.2.0 | Formulário de referência em `/form-example` | — |
| 2026-11-14 | — | Sessão do admin, suíte de navegador com Playwright, catálogo de dependências na raiz (pull requests #86, #87, #89) | ADR 0010 |
| 2026-11-15 | — | Papéis e permissões por organização, envio de e-mail, verificação de e-mail e redefinição de senha (pull requests #91, #94, #95, #97, #98) | — |
| 2026-11-24 | 1.0.0 | Páginas de auth com os blocos do tc96-ui, página de retorno em cookie do admin no lugar de `?redirect=`, documento OpenAPI | — |
| 2026-11-24 | 1.1.0 | Pacotes de infra e tooling vindos do lemind; domínios `activity` e `jobs` | — |
| 2026-11-28 | 2.0.0 | Portas e adaptadores; a capacidade `tasks` como domínio de referência; `features/<c>/` na api e nos clientes | ADR 0011 |
| 2026-11-29 | 2.1.0 | `bun run test:affected` | — |
| 2026-12-03 | 2.2.0 | CI por plano, com `ci-ok` como único check obrigatório | — |
| 2026-12-05 | 3.0.0 | Suíte de navegador em `apps/playwright`; server functions no admin; `test-cases/` | ADR 0012 |
| 2026-12-05 | 4.0.0 a 4.1.0 | Timeout nas chamadas do admin à api; a arquitetura com uma fonte só; `test:e2e:scope` | ADR 0013 |
| 2026-12-10 | 4.2.0 | `bun run env:copy` e as regras de env e de teste em documentos próprios | — |
| 2026-12-10 | 5.0.0 a 5.1.0 | Sai a revisão por agente; `.specs/` e as ADRs saem do git; um `AGENTS.md` por escopo | — |
| 2026-12-10 | 6.0.0 | `oxlint` e `knip` no lugar do `@tc96/boundaries` | — |
| 2026-12-14 | — | Planejador, hooks, nightly e release do tc96-ci-kit (pull request #171) | — |

## Waves

| Wave | Resultado que o dono consegue testar | Fecha as issues | Depende de | Status |
| --- | --- | --- | --- | --- |
| W0 | A documentação segue a estrutura que o projeto novo vai receber, com o histórico e este roteiro | — | — | In progress |
| [W1](W1-green-nightly.md) | O nightly da `main` passa | #172, #115 | — | Draft |
| [W2](W2-shared-session.md) | Uma sessão de 30 dias vale no site e no admin, e sair em um encerra os dois | #137, #141, #143 a #146, #156, #157 | W1 | Draft |
| [W3](W3-register-sign-in-reset.md) | Cadastro com e-mail confirmado, sign-in com limite por e-mail, redefinição com link de 30 minutos | #138, #139, #140, #147 a #155 | W2 | Draft |
| [W4](W4-cross-origin.md) | A api só responde às origens do site e do admin | #142, #158, #159, #160 | W2 | Draft |
| [W5](W5-tenant-isolation.md) | A api não sobe com uma role que ignora o isolamento por tenant | #52 | W1 | Draft |
| [W6](W6-organization-onboarding.md) | Quem se cadastra entra no admin com uma organização, convida e gerencia membros | — | W3 | Approved |
| [W7](W7-workspaces-and-admin.md) | Uma organização tem workspaces com os seus membros, e um admin da plataforma lista e bane pessoas | — | W6 | Approved |
| [W8](W8-route-permissions.md) | Uma rota do admin é barrada pela permissão antes de carregar | #117 | W6 | Draft |
| [W9](W9-auth-family.md) | A família de auth tem um nome só, envia e-mail de verdade e documenta o que faz | #167, #168, #169 | W4 | Draft |
| [W10](W10-only-the-base.md) | O scaffold só tem o que é base, e nenhum nome fixo do template sobra | #170, #33 | W8 | Draft |
| [W11](W11-security-audit.md) | A segurança da baseline passa em uma auditoria de ponta a ponta | #80, #118, #136, #161 a #166 | W4, W5, W9 | Draft |
| [W12](W12-init-ready.md) | A skill `project-init` cria o primeiro projeto, que nasce verde | #135, #116, #59 | W10, W11 | Draft |

W4 e W5 não dependem uma da outra; rodam uma depois da outra, na ordem que o dono preferir.

## Nível de detalhe

A W1 está especificada até o detalhe de implementação. Da W2 à W12, cada spec tem o resultado, o escopo e os critérios de aceite; o planejador revisa cada uma com o feedback da wave anterior e então pede a aprovação.

## Antes de a W1 começar

1. O dono aprova este roteiro e a spec da W1.
2. O dono confirma o que fazer com as ADRs que o [índice](../../README.md) marca "A rever".
3. O dono responde às perguntas em aberto da [W7](W7-workspaces-and-admin.md), que mudam o recorte da W6 à W8.

## Critérios de saída da fase

- Todas as waves `Done`.
- A auditoria da W11 tem veredito `PASS`.
- Nenhum achado `Major` aberto em relatório de auditoria.
- Nenhuma issue aberta que não esteja em uma wave ou marcada `backlog` pelo dono.
- Um projeto criado pela `project-init` passa em `bun run check` sem edição (BUD-01).
