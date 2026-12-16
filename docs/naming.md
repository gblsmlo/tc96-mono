# Nomes

Os nomes do scaffold e o que acontece com cada um quando um projeto nasce. Como o início roda está em [process/template.md](process/template.md), seção 1.

## Valores de hoje

| Coisa | Valor | No início de um projeto |
| --- | --- | --- |
| Repositório | `gblsmlo/tc96-mono` | o projeto ganha o próprio repositório |
| Scope dos pacotes | `@tc96` | `bun run template:init <scope>` troca por `@<scope>` |
| Nome do pacote raiz | `tc96-mono` | trocado à mão |
| Banco de desenvolvimento | `tc96` (`docker-compose.yml`) | não é trocado |
| Banco da suíte de navegador | `tc96_e2e` | não é trocado |
| Roles do Postgres | `tc96_app`, `tc96_api` (`packages/infra/database/docker/init-roles.sql`) | não são trocadas |
| Cookie de retorno do admin | `tc96_return_to` no exemplo de env (`RETURN_TO_COOKIE_NAME`) | trocado à mão; dois projetos no mesmo host leriam o cookie um do outro |
| Manifesto de cada workspace | campo `tc96` do `package.json` | fica: é o nome do formato, não do projeto |
| Versão de origem | `.tc96-template.json` | fica: registra de qual versão o projeto nasceu |

## O que o início nunca renomeia

`CHANGELOG.md`, `.tc96-template.json`, `bun.lock`, `.specs/` e o código do próprio runner (`packages/tooling/template/`), porque falam do scaffold e não do projeto (`RENAME_EXCEPTIONS` em `packages/tooling/template/src/rename.ts`).

## Regra que mantém o início barato

Cada nome do projeto é definido em um lugar só e chega ao resto por configuração. Um nome fixo espalhado pelo código é um defeito do scaffold, e não um passo a mais do início.

Hoje a regra falha nas linhas marcadas "não é trocado" e "trocado à mão" da tabela. Fechar isso é o escopo da [W10](waves/foundation/W10-only-the-base.md) e da [W12](waves/foundation/W12-init-ready.md).

## Lista de conferência do início

1. Scope dos pacotes em todo `package.json`, import e lista do `.oxlintrc.json`.
2. Nome do pacote raiz.
3. Nome do banco, do banco da suíte de navegador e das roles.
4. `RETURN_TO_COOKIE_NAME` no env do admin e em cada ambiente.
5. `README.md`, `AGENTS.md`, [product/vision.md](product/vision.md) e este arquivo.
6. Repositório e remoto.
