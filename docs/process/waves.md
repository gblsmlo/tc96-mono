# Como roda uma wave

Uma wave é a menor fatia que dá ao dono algo para abrir, testar e reagir.

## Papéis

| Papel | Faz | Nunca faz |
| --- | --- | --- |
| Dono | Aprova ADRs e specs de wave, vê cada demo, dá o feedback | — |
| Planejador | Escreve e atualiza planos, specs e ADRs | Escreve código da aplicação |
| Implementador | Constrói exatamente uma wave a partir da spec | Muda a spec, audita o próprio trabalho |
| Auditor | Revisa uma wave pronta, só leitura, em contexto novo | Corrige o que encontra |

Uma sessão tem um papel por wave.

## Regras de tamanho

- Um resultado visível por wave, dito em uma frase.
- No máximo oito critérios de aceite. Uma spec que precisa de mais é dividida.
- Alvo: um dia de trabalho de implementação. Uma wave que passa de dois dias para e é recortada pelo planejador.
- Toda wave termina com `bun run test:changed` verde na máquina, a suíte inteira verde no CI e as demos das waves anteriores ainda funcionando.

## Etapas

| # | Etapa | Quem | Saída | Portão para a próxima |
| --- | --- | --- | --- | --- |
| 1 | Spec | Planejador | `docs/waves/foundation/W<n>-*.md` | O dono muda o status para `Approved` |
| 2 | Construção | Implementador | Código em uma branch `wave/w<n>-<slug>` | Todo critério de aceite atendido |
| 3 | Autoconferência | Implementador | Nota de entrega (abaixo) | Todos os comandos da nota passam |
| 4 | Auditoria | Auditor | `docs/audits/W<n>-audit-<k>.md` | Veredito `PASS` ou `PASS WITH NOTES` |
| 5 | Demo | Dono | Roda o roteiro de demo da wave | — |
| 6 | Feedback | Dono, registrado pelo planejador | Entrada em `feedback.md` | — |
| 7 | Fechamento | Planejador | Status `Done`; a próxima spec é ajustada | — |

Um `FAIL` na etapa 4 volta à etapa 2. A correção é auditada de novo por outro auditor ([audit.md](audit.md)).

## Status de uma wave

`Draft` → `Approved` → `In progress` → `In audit` → `In demo` → `Done`.

O status é a primeira linha da spec e é repetido na tabela do [roteiro](../waves/foundation/README.md).

## Wave e issue

- Uma wave lista as issues que fecha. O pull request da wave fecha cada uma.
- O critério de aceite escrito em uma issue não é copiado para a spec: a spec cita o ID (`R1` da #136) e a issue continua sendo a fonte.
- Um problema novo encontrado durante uma wave vira uma linha em "Itens abertos" da spec e, se sobreviver ao fechamento, uma issue.

## Nota de entrega

O implementador a escreve em `docs/waves/foundation/W<n>-delivery.md` antes de pedir a auditoria. Ela contém só:

1. **Critérios**: cada ID de critério com onde está implementado (`arquivo:linha`) e como foi conferido.
2. **Comandos rodados**: cada comando e o resultado, com o trecho relevante da saída literal.
3. **Dependências adicionadas**: nome, propósito e por que o que já existe não cobre.
4. **Desvios**: o que foi construído diferente da spec, e por quê.
5. **Itens abertos**: problemas vistos fora do escopo da wave, uma linha cada.
6. **O que um projeto perde**: o que um projeto nascido antes desta wave não tem. O dono usa isto para escrever o `CHANGELOG.md`.

## Comandos de autoconferência

O conjunto mínimo, nesta ordem. Uma spec pode acrescentar.

```
bun install --frozen-lockfile
bun run format:check
bun run lint
bun run test:changed
bun run agent-docs:check
bun run test:e2e
```

`bun run test:changed` roda os tipos e os testes dos workspaces mudados e dos que dependem deles diretamente; a suíte inteira é do CI. `bun run test:e2e` precisa do banco de pé e só é obrigatório para uma wave que toca um app ou a família de auth; a forma de rodar um escopo só está em [../guidelines/testing.md](../guidelines/testing.md).

## Feedback

- O feedback do dono depois de cada demo é registrado em [../waves/foundation/feedback.md](../waves/foundation/feedback.md): data, wave, o que foi dito e a decisão de cada ponto (`fix now`, `next wave`, `backlog`, `rejected`).
- Um item `fix now` reabre a wave. Um item `next wave` entra na próxima spec antes de ela ser aprovada.
- Uma spec nunca é editada depois de `Approved` sem o dono; a mudança entra em "Mudanças na spec", no fim da spec, com a data.

## Mudando o plano

As waves seguintes mudam conforme o feedback chega. Só a próxima wave é especificada até o detalhe de implementação; as demais podem ser revisadas livremente pelo planejador até serem aprovadas.
