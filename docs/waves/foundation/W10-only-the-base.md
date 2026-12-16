Status: Draft

# W10: Só o que é base

## Resultado

O scaffold tem só o que todo projeto precisa, e nenhum nome fixo do template sobra em um projeto iniciado.

## Issues

Fecha #170 e #33. Leva o item 4 da #52 (o nome das roles).

## Estado de hoje

- Exemplos no código: `tasks` (domínio, api, admin, site), `documents` (admin), `form-example` (site), `users` (domínio, api, admin).
- Pacotes sem consumidor conhecido: `@tc96/resend` (até a W9); os demais não foram conferidos.
- Pastas sem código: `packages/auth/forms`, `packages/tooling/boundaries`.
- Nomes que o início não troca: os da tabela de [../../naming.md](../../naming.md).
- IDs de regra em comentários, contra o `AGENTS.md` (#170).

## Em escopo

- Decidir, exemplo por exemplo, o que fica como referência e o que sai (tabela abaixo).
- Tirar o que sai sem deixar código, dependência, chave de env, migration nem cenário órfão.
- Tirar as pastas sem código e os pacotes sem consumidor que o `knip` apontar.
- Um lugar só para cada nome da tabela de `naming.md`, lido pelo início.
- #170: os IDs de regra fora dos comentários.
- #33: a regra do título de pull request sem ID de ticket, no `AGENTS.md`.

## Fora de escopo

- Mudar a estrutura de `features/<c>/`.
- Escolher exemplos novos.

## Decisões em aberto

| Exemplo | Proposta | Motivo |
| --- | --- | --- |
| `tasks` | fica | é o domínio de referência de uma tabela de tenant; o dono respondeu "Nesse momento: Tasks" no plano da #135 |
| `users` | fica | é a gestão de membros da organização, parte da baseline |
| `documents` (admin) | sai | uma página sem domínio por trás |
| `form-example` (site) | a decidir | ensina o formulário com TanStack Form e Zod, mas não é de nenhuma capacidade |
| `activity`, `jobs`, `ai`, `storage` | a decidir | vieram do lemind na 1.1.0; não foi conferido quem os usa |

Toda linha é do dono.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W10-AC1 | Cada exemplo da tabela tem a decisão do dono registrada nesta spec | a spec |
| W10-AC2 | O que saiu não deixa rastro | `git grep` do nome, `bun run lint` (knip) e `bun run db:migrate` em um banco novo |
| W10-AC3 | Nenhuma pasta de workspace sem código | `find` |
| W10-AC4 | Um projeto iniciado com outro scope não tem `tc96` em nome de banco, role ou cookie | o início em uma pasta de rascunho e `git grep` |
| W10-AC5 | Nenhum ID de regra, número de ADR ou ID de spec em comentário | o `git grep` da #170 |
| W10-AC6 | `bun run check` e a suíte de navegador passam | os comandos |

## Itens abertos

- Trocar o nome das roles muda migrations já escritas. A forma de fazer isso sem editar migration à mão é parte da construção, como a #52 pede.
