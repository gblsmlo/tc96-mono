# vendor/tc96-core

Os sete tarballs da família de auth do [tc96-core](https://github.com/gblsmlo/tc96-core), todos na versão `0.1.0` (a família anda em lockstep, com a fachada `@tc96/core-server`), empacotados do commit `beb1001` (branch `feat/core-architecture`, onda 4 da CORE-04: a fachada renomeada de `@tc96/core` para `@tc96/core-server`, a entrada `./server` de `actions` e cada entrada compilada para a sua plataforma); nenhum tem tag ainda, porque a tag `core-auth-v0.1.0` só existirá na primeira release:

| Tarball | Pacote | Quem usa |
| --- | --- | --- |
| `tc96-core-auth-schemas-0.1.0.tgz` | `@tc96/core-auth-schemas` | `@tc96/database` (`src/schemas/auth.ts`) |
| `tc96-core-auth-config-0.1.0.tgz` | `@tc96/core-auth-config` | `@tc96/api` (`createAuth`, `authEnv`) |
| `tc96-core-auth-api-0.1.0.tgz` | `@tc96/core-auth-api` | `@tc96/api` (`authPlugin`) |
| `tc96-core-auth-actions-0.1.0.tgz` | `@tc96/core-auth-actions` | `@tc96/web` (`redirectTo`, da entrada `.`; e, por dentro, as ações dos formulários). Os handlers de BFF (`proxyAuthRequest`, `fetchSessionUser`) ficam em `@tc96/core-auth-actions/server` |
| `tc96-core-auth-hooks-0.1.0.tgz` | `@tc96/core-auth-hooks` | `@tc96/web` (`createAuthClient`, em `features/auth/lib/auth-client.ts`) |
| `tc96-core-auth-forms-0.1.0.tgz` | `@tc96/core-auth-forms` | `@tc96/web` (`SignInForm`, `SignUpForm`, `AuthFormsProvider`) |
| `tc96-core-server-0.1.0.tgz` | `@tc96/core-server` | `@tc96/api` (`createAuth`, `authEnv`, `authPlugin`, `Auth`: a fachada re-exporta `config` e `api`) |

São os artefatos do `bun pm pack` de cada pacote, depois do `bun run build` do tc96-core: exatamente o que o workflow de release sobe para o npm. Ficam aqui só até o registro npm ser configurado.

## Como entram no install

- `packages/infra/database/package.json`, `apps/api/package.json` (só `@tc96/core-server`) e `apps/web/package.json` declaram os pacotes com `file:` apontando para estes tarballs.
- O `package.json` da raiz tem um `overrides` para cada um dos seis nomes `@tc96/core-auth-*`, apontando para o mesmo tarball (a fachada `@tc96/core-server` não precisa: nenhum membro depende dela). Sem ele, o Bun resolve as dependências transitivas exatas da família contra o npm (o `config` e o `actions` dependem de `@tc96/core-auth-schemas@0.1.0`, o `api` de `@tc96/core-auth-config@0.1.0`, o `hooks` de `actions` e `schemas`, o `forms` de `actions`, `hooks` e `schemas`), e o install falha com 404.
- O install precisa do Bun >= 1.4.4: o Bun 1.3.14 falha ao extrair tarballs `file:` (`ENOENT extracting tarball`). Por isso, ao adotar estes pacotes, o `packageManager` da raiz subiu de `bun@1.3.14` para `bun@1.4.4`, e os três Dockerfiles para `oven/bun:1.4.4-alpine`; o CI lê a versão do `packageManager`.
- Os tarballs são commitados de propósito: o CI roda `bun install --frozen-lockfile`, e o `bun.lock` guarda o caminho e o hash (`sha512`) de cada um.

## Quando o npm existir

1. Troque cada `file:../../vendor/tc96-core/...` pela versão publicada (`"@tc96/core-auth-config": "0.1.0"`, e assim por diante).
2. Tire os seis `@tc96/core-auth-*` do `overrides` da raiz (o `vite` fica).
3. Apague esta pasta e rode `bun install`.

## Atualizando antes disso

No tc96-core, rode `bun run build` e, em cada `packages/auth/{schemas,config,api,actions,hooks,forms}` e em `packages/core-server`, `bun pm pack --destination <tc96-mono>/vendor/tc96-core`; depois apague os `dist/` do tc96-core. Troque os nomes dos arquivos nos `file:` e no `overrides` se a versão mudou, rode `bun install` e `bun run db:generate` (uma versão nova pode mudar colunas; veja o `CHANGELOG.md` da família). Com a mesma versão, o nome do tarball não muda e o `bun install` (mesmo com `--force`) mantém o `sha512` antigo do `bun.lock` e instala o conteúdo velho: troque só as linhas `"@tc96/core-…": ["@tc96/core-…@…tgz", …, "sha512-…"]` pelo hash novo (`openssl dgst -sha512 -binary <tgz> | base64`), apague `node_modules/@tc96/core-*` e rode `bun install --frozen-lockfile`. Não apague as entradas para o Bun recriá-las: isso re-resolve dependências de terceiros.
