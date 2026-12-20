# 0018. Revisão do stack sem achado crítico

Status: accepted · Date: 2026-12-20 · Supersedes: — · Superseded by: —
Audit: stack.review

## Context

A auditoria `project-audit` pede, no nível L4, as revisões do plugin tc96 de
cada biblioteca do stack: `react-review`, `tanstack-review`, `zod`,
`drizzle-schema`, `drizzle-query` e `elysia`. O nível passa quando nenhuma
revisão tem achado crítico. As seis rodaram no repositório inteiro, só leitura,
no commit `afa98bc`.

| Revisão | Crítico | Alto | Médio | Baixo |
|---|---|---|---|---|
| `react-review` | 0 | 0 | 8 | 7 |
| `tanstack-review` | 0 | 0 | 0 | 5 |
| `zod` | 4 | 2 | 4 | 4 |
| `drizzle-schema`, `drizzle-query` | 0 | 0 | 2 | 5 |
| `elysia` | 0 | 0 | 2 | 3 |

Os 4 críticos do `zod` eram `SCH-03`, `SCH-04` e `SCH-06`, críticos pela
tabela de [schema-first](../foundations/schema-first.md). O PR #190 corrigiu os
quatro (`5da5ab0`).

## Decision

O L4 está atingido: nenhuma revisão do stack tem achado crítico depois do
`5da5ab0`.

## Options considered

| Option | For | Against |
|---|---|---|
| Registrar o veredito (escolhida) | a auditoria mostra o nível atingido nas próximas rodadas | o registro envelhece com o código |
| Rodar as seis revisões a cada auditoria | o veredito é sempre atual | cada rodada custa as seis revisões |

## Consequences

- Os achados altos, médios e baixos continuam abertos, cada um no seu PR. Os
  2 altos do `zod` (coerção nos contratos de lista; e-mail conferido antes do
  `.trim()`) tornam schemas compartilhados mais restritos e passam pelo
  `SCH-10`.
- Uma mudança grande no código revisado pede as revisões de novo; este registro
  é então substituído.
