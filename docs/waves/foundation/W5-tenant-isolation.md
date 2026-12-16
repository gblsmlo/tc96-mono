Status: Draft

# W5: Isolamento por tenant endurecido

## Resultado

A api não sobe quando a conexão com o banco usa uma role que ignora o isolamento por tenant, e cada exceção ao isolamento tem uma decisão escrita.

## Issues

Fecha #52.

## Estado de hoje

- As tabelas de tenant têm RLS. O RLS não vale para um superusuário, para uma role com `BYPASSRLS` nem para a dona das tabelas: um `DATABASE_URL` errado desliga o isolamento sem aviso.
- `members` e `invitations` ficam fora do RLS, porque o Better Auth as lê antes de haver organização ativa.
- As roles `tc96_app` e `tc96_api` têm nome fixo.

## Em escopo

- Item 1 da #52: a guarda no boot da api, com teste.
- Item 2: a decisão sobre `members` e `invitations`, escrita, e a conferência de que toda consulta a elas filtra por organização.
- Item 3: a comparação do predicado da policy menos frágil a uma troca de versão do Postgres.

## Fora de escopo

- Item 4 da #52, o nome das roles: vai com os outros nomes fixos, na [W10](W10-only-the-base.md).

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W5-AC1 | A api se recusa a subir conectada como superusuário, com `BYPASSRLS` ou como dona das tabelas de tenant | um teste por caso |
| W5-AC2 | A api sobe com a role de aplicação | o teste e o `docker compose up` |
| W5-AC3 | A decisão sobre `members` e `invitations` está em uma ADR | a ADR, `Accepted` pelo dono |
| W5-AC4 | Toda consulta a `members` e `invitations` filtra por organização | um teste que falha quando o filtro some |
| W5-AC5 | O teste do predicado da policy passa na versão do Postgres do compose e não compara texto cru | o teste e o diff |

## Roteiro de demo

1. Trocar o `DATABASE_URL` da api pelo do usuário `postgres` e subir: a api para no boot e diz por quê.
2. Voltar ao valor certo: a api sobe.

## Itens abertos

—
