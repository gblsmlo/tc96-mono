Status: Draft

# W3: Cadastro, sign-in e redefinição de senha

## Resultado

Uma pessoa se cadastra confirmando o e-mail, entra com um limite de 5 falhas por e-mail e redefine a senha com um link de 30 minutos, do qual só o mais novo funciona.

## Issues

Fecha #138 (com #147, #148), #139 (com #149 a #153) e #140 (com #154, #155). Os critérios são os da issue #136.

## Estado de hoje

- O cadastro já exige a verificação do e-mail e responde igual para um e-mail novo e um repetido.
- O limite de tentativas é o do Better Auth, por IP e só em produção; não há limite por e-mail nem tabela de falhas.
- O link de redefinição vale 1 hora, e um pedido novo não invalida o anterior.

## Em escopo

- F1 da #136, regras R5 a R7: o cadastro, a confirmação do e-mail, as recusas.
- F2, regras R8 a R11: o sign-in, uma recusa só para e-mail desconhecido e senha errada, a volta depois do sign-in, o limite por e-mail ao lado do limite por IP.
- F3, regras R12 a R15: o pedido que não revela nada, as regras do link, o fim das sessões, as recusas.
- A tabela que registra as falhas de sign-in (#149) e a contagem pela api (#151).
- As mensagens em português do limite e da origem recusada (#152).

## Fora de escopo

- Login social, link mágico, MFA: fora da #136.
- Provedor de e-mail de produção: W9.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W3-AC1 | R5 e R6 da #136: o cadastro e a confirmação do e-mail | os cenários que as regras citam |
| W3-AC2 | R7: as recusas do cadastro | os cenários que a R7 cita |
| W3-AC3 | R8 e R9: o sign-in e a recusa única | os cenários que as regras citam |
| W3-AC4 | R10: a volta depois do sign-in | o cenário, no navegador |
| W3-AC5 | R11: a sexta falha para um e-mail em 15 minutos é recusada | os cenários que a R11 cita, com o banco |
| W3-AC6 | R12 e R13: o pedido que não revela nada, e o link de 30 minutos do qual só o mais novo funciona | os cenários que as regras citam |
| W3-AC7 | R14 e R15: a redefinição encerra as sessões, e as recusas | os cenários que as regras citam |
| W3-AC8 | A migration da tabela de falhas roda em um banco novo e em um já migrado | `bun run db:migrate` nos dois |

## Roteiro de demo

1. Cadastrar um e-mail com espaços e maiúsculas; abrir o link do log da api; entrar com o e-mail em minúsculas.
2. Errar a senha 5 vezes; a sexta tentativa, mesmo com a senha certa, é recusada com a mensagem do limite.
3. Pedir a redefinição duas vezes; o primeiro link é recusado, o segundo funciona.
4. Depois da redefinição, a sessão aberta em outra aba não vale mais.

## Itens abertos

- Esta wave tem 8 critérios, o teto. Se a construção passar de dois dias, o planejador a divide em cadastro e sign-in de um lado, redefinição do outro.
