Status: Draft

# W1: Nightly verde

## Resultado

O nightly da `main` passa, com os dois testes de navegador que hoje falham provando o redirecionamento do admin e o sign-out.

## Issues

Fecha #172 e #115.

## O que se sabe

- O workflow `nightly` falha na `main` desde 2026-12-14, no commit `33259a0`; o workflow `ci` do mesmo commit passa.
- O job que falha é `e2e / e2e`, com 2 testes:
  - `apps/playwright/src/auth/admin-guard.e2e.ts`: a rota do admin sem sessão vai ao sign-in e volta.
  - `apps/playwright/src/auth/sign-out.e2e.ts`: sair no admin leva de volta ao sign-in.
- Os dois falham em `expect(locator).toBeVisible()`, com `element(s) not found` (execução 49835521433).
- A #115 descreve o setup do sign-in esperando a hidratação de forma instável. Se é a mesma causa, não foi conferido.

## Em escopo

- Reproduzir as duas falhas na máquina, com `bun run test:e2e:scope auth`.
- Achar a causa e dizer, na nota de entrega, se é do teste, do setup ou do app.
- Corrigir no lugar da causa. Um teste que espera pelo sinal errado é corrigido no teste; um defeito do app é corrigido no app.
- Conferir se a #115 tem a mesma causa e fechá-la junto, ou dizer por que não.

## Fora de escopo

- Qualquer regra nova de sessão, cookie ou redirecionamento: é da W2.
- Trocar a forma de o nightly rodar.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W1-AC1 | Os dois testes passam 5 vezes seguidas na máquina | `--repeat-each 5` nos dois arquivos, com a saída na nota de entrega |
| W1-AC2 | A suíte de navegador inteira passa | `bun run test:e2e` |
| W1-AC3 | O nightly da `main` passa depois do merge | a execução do workflow; a #172 se fecha sozinha |
| W1-AC4 | A causa está escrita, com `arquivo:linha` | a nota de entrega |
| W1-AC5 | Nenhum teste foi marcado `skip` ou `fixme` para passar | o diff |

## Roteiro de demo

1. Abrir a última execução do `nightly` na `main`: verde.
2. Com os apps de pé, abrir `http://localhost:4000/tasks` sem sessão: o navegador vai ao `/sign-in` do site.
3. Entrar: o navegador volta a `/tasks` do admin.
4. No menu do usuário, escolher "Sair": o navegador vai ao `/sign-in` e `/tasks` não abre mais.

## Itens abertos

—
