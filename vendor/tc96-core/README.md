# vendor/tc96-core

Os seis tarballs da família de auth do [tc96-core](https://github.com/gblsmlo/tc96-core), todos na versão `0.1.0` (a família anda em lockstep): os três do servidor empacotados do commit `fb6e7b0` (branch `feat/core-auth-foundation`) e os três do cliente do commit `969ef5f` (branch `feat/core-auth-client`, CORE-03); nenhum tem tag ainda, porque a tag `core-auth-v0.1.0` só existirá na primeira release:

| Tarball | Pacote | Quem usa |
| --- | --- | --- |
| `tc96-core-auth-schemas-0.1.0.tgz` | `@tc96/core-auth-schemas` | `@tc96/database` (`src/schemas/auth.ts`) |
| `tc96-core-auth-config-0.1.0.tgz` | `@tc96/core-auth-config` | `@tc96/api` (`createAuth`, `authEnv`) |
| `tc96-core-auth-api-0.1.0.tgz` | `@tc96/core-auth-api` | `@tc96/api` (`authPlugin`) |
| `tc96-core-auth-actions-0.1.0.tgz` | `@tc96/core-auth-actions` | `@tc96/web` (`redirectTo`; e, por dentro, as ações dos formulários) |
| `tc96-core-auth-hooks-0.1.0.tgz` | `@tc96/core-auth-hooks` | `@tc96/web` (`createAuthClient`, em `features/auth/lib/auth-client.ts`) |
| `tc96-core-auth-forms-0.1.0.tgz` | `@tc96/core-auth-forms` | `@tc96/web` (`SignInForm`, `SignUpForm`, `AuthFormsProvider`) |

São os artefatos do `bun pm pack` de cada pacote, depois do `bun run build` do tc96-core: exatamente o que o workflow de release sobe para o npm. Ficam aqui só até o registro npm ser configurado.

## Como entram no install

- `packages/infra/database/package.json`, `apps/api/package.json` e `apps/web/package.json` declaram os pacotes com `file:` apontando para estes tarballs.
- O `package.json` da raiz tem um `overrides` para cada um dos seis nomes, apontando para o mesmo tarball. Sem ele, o Bun resolve as dependências transitivas exatas da família contra o npm (o `config` e o `actions` dependem de `@tc96/core-auth-schemas@0.1.0`, o `api` de `@tc96/core-auth-config@0.1.0`, o `hooks` de `actions` e `schemas`, o `forms` de `actions`, `hooks` e `schemas`), e o install falha com 404.
- O install precisa do Bun >= 1.4.4: o Bun 1.3.14 falha ao extrair tarballs `file:` (`ENOENT extracting tarball`). Por isso, ao adotar estes pacotes, o `packageManager` da raiz subiu de `bun@1.3.14` para `bun@1.4.4`, e os três Dockerfiles para `oven/bun:1.4.4-alpine`; o CI lê a versão do `packageManager`.
- Os tarballs são commitados de propósito: o CI roda `bun install --frozen-lockfile`, e o `bun.lock` guarda o caminho e o hash (`sha512`) de cada um.

## Quando o npm existir

1. Troque cada `file:../../vendor/tc96-core/...` pela versão publicada (`"@tc96/core-auth-config": "0.1.0"`, e assim por diante).
2. Tire os seis `@tc96/core-auth-*` do `overrides` da raiz (o `vite` fica).
3. Apague esta pasta e rode `bun install`.

## Atualizando antes disso

No tc96-core, rode `bun run build` e, em cada `packages/auth/{schemas,config,api,actions,hooks,forms}`, `bun pm pack --destination <tc96-mono>/vendor/tc96-core`; depois apague os `dist/` do tc96-core. Troque os nomes dos arquivos nos `file:` e no `overrides` se a versão mudou, rode `bun install` e `bun run db:generate` (uma versão nova pode mudar colunas; veja o `CHANGELOG.md` da família).
