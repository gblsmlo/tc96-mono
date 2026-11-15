---
feature: auth-02-safe-redirect
adr: ADR-0003
source: issue #73 (auditoria de auth de 2026-11-14, achados M3 e M6) e o contrato de `?redirect=` da #72 (PR #86)
status: Draft
---

# AUTH-02 · Uma regra só para seguir o `?redirect=`

Legenda: **Fato** = lido no código, com `caminho:linha` (relativo à raiz do tc96-mono, em `origin/main` @ f9810e7); **Decidido** = escolhido no plano da issue #73 ou no PR que a fecha.

### Resumo

O admin manda o visitante sem sessão para `/sign-in?redirect=<URL absoluta do admin>` e monta esse `returnTo` com uma regra contra open redirect (`absoluteReturnTo`). A web precisa seguir o `?redirect=` com a mesma regra. Em vez de duas cópias, a regra vira `safeRedirect(value, appUrl)` de `@tc96/auth-actions`, nas duas entradas (`.` e `./server`), como o `loginUrl`. O admin passa a chamá-la; a web a aplica nas páginas de login e cadastro.

### Objetivos e não objetivos

- **Objetivos:**
  1. `safeRedirect(value, appUrl)` devolve `value` absoluto na origem de `appUrl` (ainda codificado como veio) ou a home de `appUrl` (`<origem>/`).
  2. O `absoluteReturnTo` do admin chama `safeRedirect` e mantém o comportamento (os testes de `apps/admin/test/session.test.ts` não mudam).
  3. As páginas de auth da web seguem o `?redirect=` por `safeRedirect` em `PUBLIC_ADMIN_URL`.
  4. `authClientEnv` aceita só URLs `http:`/`https:`.
- **Não objetivos:**
  - Mudar o formato do `?redirect=` (continua uma URL absoluta do admin, `loginUrl` com `returnTo`).
  - Specs e2e das jornadas 3 e 4 da #80 (ficam na #80).

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| A regra do `returnTo` | `@tc96/admin` | `apps/admin/src/features/auth/api/get-session.ts` e `apps/admin/README.md`, passo 3 do fluxo |
| `loginUrl` (duas entradas, uma fonte) | `@tc96/auth-actions` | `packages/auth/actions/README.md` |
| `useRedirectSignedIn` | `@tc96/auth-hooks` | `packages/auth/hooks/README.md` |

### Fornece

- **Shape (Decidido):** `safeRedirect(value: string | null | undefined, appUrl: string): string`, exportada por `@tc96/auth-actions` e `@tc96/auth-actions/server`.
- **Invariantes:**
  - aceita só um caminho que começa com `/` ou uma URL absoluta `http(s)://`;
  - cai na home quando `value` é vazio, tem mais de 4096 caracteres, começa com `//` (mesmo `//<host do app>/x`), tem outro esquema (`javascript:`, `data:`, `blob:`) ou credenciais, resolve numa URL absoluta com mais de 4096 caracteres, ou quando ele ou alguma forma decodificada (até parar de mudar, no máximo 4 vezes) tem caractere de controle ou `\` (crus ou codificados, como `/%00`), começa com `//`, ou resolve em outra origem ou num `pathname` que começa com `//`;
  - é idempotente: `safeRedirect(safeRedirect(x, a), a) === safeRedirect(x, a)`, porque o limite vale para a resposta (a web leva a resposta de uma página de auth para a outra no `?redirect=`);
  - nunca lança para um `value` qualquer; lança `TypeError` se `appUrl` não for uma URL absoluta http(s) (o env já a valida).
- **Fato:** a regra original está em `apps/admin/src/features/auth/api/get-session.ts:16-56` (`origin/main` @ f9810e7), com `URL.parse`; a versão compartilhada usa `new URL` num `try`, porque roda também no navegador, onde `URL.parse` falta em navegadores anteriores a 2024.

### Critérios de aceitação

- AC-1: `safeRedirect` aceita `/users` e `<admin>/users` e recusa `//evil.example`, `https://evil.example`, `/\evil.example`, `javascript:alert(1)`, `/..//evil`, `/%2e%2e%2f%2fevil`, `/%252F%252Fevil`, `//<host do admin>/x` e `/%00`, caindo na home; é idempotente nas entradas aceitas; e lança `TypeError` para um `appUrl` que não é http(s).
- AC-2: as duas entradas exportam `safeRedirect`, com a mesma resposta nos dois bundles; `test/entries.test.ts` e o README listam o export.
- AC-3: o `absoluteReturnTo` do admin delega a `safeRedirect` e os testes do admin passam sem mudança.
- AC-4: a web segue o `?redirect=` só por `safeRedirect`, e o teste das páginas cobre um destino válido e `//evil.example`.
- AC-5: `bun run check` verde.

### Alternativas consideradas

- **Uma cópia da regra na web** (`features/auth/lib/safe-redirect.ts`, como o plano da #73 sugeria): perdeu porque a regra já tinha um segundo consumidor (o admin) e o AGENTS.md manda validação de auth para a família, não para o app; duas cópias de uma regra de segurança divergem.
- **Só comparar `origin`**: perdeu porque `new URL('/..//evil', admin)` tem a origem do admin e `pathname` `//evil`, que outro leitor pode tratar como host.
