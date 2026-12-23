# Tasks · O app de celular

O app é opcional (decisão [0020](../../docs/decisions/0020-optional-native-apps.md)). O aceite do esquema do app pela api está em [cross-origin.md](../authentication/cross-origin.md), AUTH-ORIGIN-23 a 25.

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| TASKS-MOBILE-01 | Cada pedido de tasks leva o cookie da sessão daquele momento | automated | integration | critical | security | `apps/mobile/test/tasks-requests.test.ts::listTasks > sends the session cookie of the moment in each request, and gives the page` |
| TASKS-MOBILE-02 | Sem sessão, sem organização ou com a api em erro, o app diz por que não há tasks | automated | integration | high | regression | `apps/mobile/test/tasks-requests.test.ts::listTasks > a %i answers why there is no page: %s` |
| TASKS-MOBILE-03 | Sem rede, o pedido vira uma falha com mensagem, sem quebrar a tela | automated | integration | high | regression | `apps/mobile/test/tasks-requests.test.ts::listTasks > an api that cannot be reached is a failure, not a throw` |
| TASKS-MOBILE-04 | A pessoa entra, vê as tasks, fecha o app, abre de novo e continua na conta | manual | e2e | critical | smoke | à mão, num aparelho ou emulador |

## Lacunas

- TASKS-MOBILE-04 ainda não foi executado: falta um aparelho ou emulador.
- As telas não têm teste de componente: `jest-expo` seria um segundo runner ao lado do `bun test`.
