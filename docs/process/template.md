# Template

Este documento é a fonte das regras do template: como um projeto nasce de um clone, como o `CHANGELOG.md` e a versão registrada andam juntos e quando uma mudança começa aqui ou no projeto. O [`AGENTS.md`](../../AGENTS.md) só aponta para cá.

## Sumário

1. [Iniciar um projeto](#1-iniciar-um-projeto)
2. [`CHANGELOG.md` e versão](#2-changelogmd-e-versão)
3. [Conferir a deriva](#3-conferir-a-deriva)
4. [Onde uma mudança começa](#4-onde-uma-mudança-começa)

---

## 1. Iniciar um projeto

`bun run template:init <scope>` inicia um projeto a partir de um clone:

- Renomeia `@tc96/` para `@<scope>/` em todo lugar, menos em `.specs/**`, `CHANGELOG.md`, `.tc96-template.json`, `bun.lock` e no código do próprio runner.
- Roda `bun install`.
- Prepara os arquivos de env ([Env, seção 2](../guidelines/env.md#2-como-os-arquivos-nascem)).
- Roda `docker compose up -d --wait db` e `bun run db:migrate` (`--skip-db` pula os dois).

É idempotente com o mesmo scope, e um passo que falha se nomeia e lista o que ainda falta rodar. O banco, o usuário dele e os nomes do compose continuam `tc96`.

## 2. `CHANGELOG.md` e versão

O `CHANGELOG.md` é o do template: o mais novo primeiro, `## <semver> — <date>`, uma linha por mudança, e uma linha `Ação no projeto:` quando um projeto precisa portar algo à mão. O major sobe quando a mudança exige essa ação, o minor para uma capacidade nova, o patch para uma correção; o `.tc96-template.json` sobe junto. Quem escreve a entrada e sobe a versão é o dono, ao publicar; um agent não edita nenhum dos dois e diz no pull request o que um projeto precisa portar.

O `.tc96-template.json` (`{ "source": "gblsmlo/tc96-mono", "version": "<semver>" }`) registra a versão do template de que o projeto nasceu; o projeto sobe a versão à mão depois de portar as entradas até ela.

## 3. Conferir a deriva

`bun run template:check` compara a versão registrada com a entrada mais nova do `CHANGELOG.md` do template. Sai com 0 em dia, 1 atrasado (listando as entradas a portar) e 2 ilegível. Não faz parte do `bun run check`.

De onde ele lê o changelog:

- `--changelog <caminho ou url>`;
- `TC96_TEMPLATE_CHANGELOG`;
- a `main` da origem no GitHub, pela API de contents, autenticada com `GITHUB_TOKEN`, `GH_TOKEN` ou o token do `gh` quando o template é privado. O token vai só para hosts do GitHub.

## 4. Onde uma mudança começa

Uma melhoria genérica (auth, tooling, o toolkit, uma regra) começa no template, entra no `CHANGELOG.md` dele e é portada para os projetos vivos. Uma mudança específica do projeto fica no projeto.

Quando dois ou mais produtos em produção pagam duas vezes no trimestre pela mesma correção, ou uma correção de segurança é aplicada à mão em mais de um repositório, extraia só essa família de volta para um pacote publicado.
