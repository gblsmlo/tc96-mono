Status: Draft

# W7: Workspaces e admin

## Resultado

Uma organização tem workspaces, e existe um papel de admin com o que só ele pode fazer.

Esta spec não está pronta para aprovação: o resultado depende das decisões abaixo.

## Issues

Nenhuma issue aberta cobre isto.

## Estado de hoje

- O plugin `organization` roda sem teams (`packages/auth/config/src/create-auth.ts`).
- Os statements de `team` já estão copiados em `packages/auth/schemas/src/access/statements.ts`, sem uso.
- "Admin" hoje é só o papel `admin` dentro de uma organização. O plugin `admin` do Better Auth, que dá um papel acima das organizações, não é usado.
- "Workspace" já é um nome usado no código para outra coisa: o layout `workspace-layout.tsx` e o store lido com `useWorkspace`, nos dois clientes.

## Decisões em aberto

| # | Pergunta | Quem decide |
| --- | --- | --- |
| 1 | Workspace é o `team` do Better Auth, com outro nome, ou uma tabela própria do scaffold? | dono |
| 2 | Um dado de tenant (uma task) pertence à organização ou a um workspace? Se for a um workspace, o isolamento do banco muda. | dono |
| 3 | "Admin" é o papel `admin` da organização, que já existe, ou um admin da plataforma inteira, acima das organizações? | dono |
| 4 | O nome "workspace" fica com o conceito novo, e o layout e o store dos clientes mudam de nome? | dono |

## Em escopo

A escrever depois das decisões. O mínimo, qualquer que seja a resposta:

- A decisão registrada em uma ADR.
- Os statements e os papéis em `@tc96/auth-schemas/access`, com a matriz conferida por teste.
- Os cenários em `test-cases/authorization/`.

## Fora de escopo

- Cobrança, planos e limites por organização.

## Critérios de aceite

A escrever depois das decisões, no máximo oito.

## Itens abertos

- A resposta à pergunta 2 pode reabrir a [W5](W5-tenant-isolation.md).
