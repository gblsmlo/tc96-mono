# 0009. Sem `bun lint`, as regras de hooks do React são cobertas por testes sob `<StrictMode>` na família auth

- **Status:** Accepted (dono, na issue #78 em 2026-11-14)
- **Date:** 2026-11-14
- **Origin:** issue #78 ("[ci] Decide how the rules of hooks are checked while there is no bun lint"), achado E3 da auditoria de auth de 2026-11-14, e o plano do dono na mesma issue
- **Supersedes:** none. Estende a ADR-0008 (Bun como runtime e toolkit) com a checagem das regras de hooks enquanto não há `bun lint`, sem substituí-la.

## Context

A ADR-0008 tirou o Vite+ do template e, com ele, o `vp lint` (oxlint), que cobria qualidade geral de código, sem regras de React configuradas. O que ficou no lugar espera o `bun lint`:

- `bunfig.toml:29`: "1.4.4 has no `bun lint`, so no script runs it and the gate does not depend on it". A região `[lint]` é gerada pelo `@tc96/boundaries` e só cobre importações (`no-restricted-imports`).
- O script `check` é `format:check && typecheck && test && test:tooling`: nenhum linter roda no gate.
- Um Hook depois de um early return, uma dependência faltando num efeito e um render impuro na web, no admin, no `@tc96/auth-hooks` e no `@tc96/auth-forms` só são pegos na revisão.

Os testes que renderizam ficam na família auth: `@tc96/auth-hooks` e `@tc96/auth-forms` carregam `@tc96/test-kit/happy-dom` e `@tc96/test-kit/testing-library` pelo próprio `bunfig.toml`. A web e o admin não têm teste de render. O `@testing-library/react` instalado (16.3.3) aceita `configure({ reactStrictMode: true })`, que envolve todo `render` e `renderHook` em `<StrictMode>`; uma chamada pode desligar com `reactStrictMode: false`.

## Decision

Vamos cobrir as regras de hooks mais arriscadas com testes. O preload `@tc96/test-kit/testing-library` chama `configure({ reactStrictMode: true })`, então todo teste de hook e de formulário do `@tc96/auth-hooks` e do `@tc96/auth-forms` renderiza sob `<StrictMode>`: o React chama cada componente duas vezes por render e roda cada efeito como setup, cleanup e setup na montagem. Um render que escreve fora de si ou um efeito sem o cleanup correspondente roda duas vezes, e um teste que confere esse efeito externo (quantas chamadas, quantos listeners, o que foi escrito) falha; um teste que não o confere continua passando. Cada um dos dois pacotes tem `test/strict-mode.test.tsx`, que prova que o wrapper está aplicado: um efeito registra setup, cleanup, setup (hooks) e o corpo de um componente roda duas vezes (forms), e os dois falham quando o wrapper sai do preload ou do `bunfig.toml`.

Quando um Bun estável trouxer `bun lint` com as regras de React (`rules-of-hooks` e `exhaustive-deps`), ele entra no `check` pela região `[lint]` que já existe (ADR-0008), e o StrictMode dos testes continua.

**Axis that decided it:** operating cost

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| (1) Aceitar a lacuna até o `bun lint` estável e só registrá-la numa ADR | Deixa a família auth sem nenhuma checagem das regras de hooks, e o custo da opção 3 é uma linha no preload do kit. |
| (2) Um linter só para as regras de React (oxlint com `react` e `react-hooks`) como devDependency de um runner | Contraria o "Bun como toolkit" da ADR-0008, que já recusou Biome e oxlint como linter: seria um segundo toolchain para manter, pinar e portar para cada projeto até o `bun lint` chegar. |

## Consequences

- **Gains:** sem dependência nova e sem toolchain paralelo; o StrictMode faz um render impuro ou um efeito sem cleanup rodar duas vezes, e os testes que já conferem o efeito externo passam a falhar; o mecanismo fica no kit (genérico, não conhece nenhum workspace), então qualquer pacote que carregar o preload herda o StrictMode.
- **Costs:**
  - aceito pelo dono: um Hook depois de um early return e uma dependência faltando num efeito continuam só na revisão. O React só acusa uma ordem de hooks diferente (`Rendered more hooks than during the previous render`) quando um teste passa pelos dois ramos, com ou sem StrictMode, e nenhum teste acusa uma dependência faltando por si;
  - a web e o admin não têm teste de render, então as regras de hooks deles ficam só na revisão;
  - um efeito que toca um sistema externo precisa de cleanup que o desfaça ou o cancele. O `useRedirectSignedIn` chamava `redirectTo` duas vezes sob StrictMode; agora agenda o redirect numa tarefa e o cleanup o cancela, e os testes esperam essa tarefa antes de contar as chamadas. Para o usuário, o redirect sai uma tarefa depois (o navegador pode atrasar o timer numa aba em segundo plano) não sai se a página desmontar ou a sessão sumir antes de ele rodar, e vai só para a url nova se a url mudar antes;
  - o StrictMode só derruba um teste que confere o efeito externo: um teste de hook que toca um sistema externo (navegação, timer, listener, armazenamento, rede) precisa afirmar sobre ele, com a contagem exata de chamadas, ou o efeito duplicado passa em silêncio;
  - `reactStrictMode: false` numa chamada desliga o wrapper. Só se usa com um comentário que diga por quê, e a revisão confere.
- **Verifiable invariants:**
  1. `packages/tooling/test-kit/src/testing-library.ts` chama `configure({ reactStrictMode: true })`. Tipo: unit, provado pelos testes do item 2.
  2. `packages/auth/hooks/test/strict-mode.test.tsx` e `packages/auth/forms/test/strict-mode.test.tsx` falham quando o `render` ou o `renderHook` não estão sob `<StrictMode>`. Tipo: unit, rodado por `bun run test`.
  3. O `bunfig.toml` do `@tc96/auth-hooks` e do `@tc96/auth-forms` carrega `@tc96/test-kit/testing-library` depois de `@tc96/test-kit/happy-dom`. Tipo: unit, os mesmos testes do item 2.

## Revisit

Revisitar quando sair a primeira versão estável do Bun com `bun lint` e regras de React (`rules-of-hooks`, `exhaustive-deps`), ou em 2027-05-14, o que vier antes. Nessa revisão: ligar o `bun lint` no `check` se ele existir; se não existir, decidir de novo entre esperar e a opção 2, numa ADR nova que substitua esta.

## Open questions
