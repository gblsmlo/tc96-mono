Status: Draft

# W2: Sessão compartilhada

## Resultado

Uma sessão de 30 dias vale no site e no admin, é renovada pelo uso, e sair em qualquer um dos dois encerra os dois.

## Issues

Fecha #137 (com #143, #144, #145, #146) e #141 (com #156, #157). Os critérios são os da issue #136, aprovados pelo dono em 2026-12-11.

## Estado de hoje

- O cookie da sessão dura 7 dias, o padrão do Better Auth: `createAuth` não define a opção `session` (`packages/auth/config/src/create-auth.ts`).
- O site não tem como sair; o admin tem.
- O admin já abre com a sessão do site e já guarda a página pedida em um cookie próprio.

## Em escopo

- F4 da #136, regras R1 a R4: duração de 30 dias, renovação depois de 15, `GET /me`, sign-out.
- F5 da #136, regras R16 a R20: uma sessão para os dois apps, o redirecionamento e a volta, sair em qualquer um.
- O cookie renovado chegando ao navegador por toda rota da api e pelo admin (#144, #145).
- Os cenários `AUTH-SESS-*` de `test-cases/authentication/` que cada regra cita.

## Fora de escopo

- Cadastro, sign-in e redefinição: W3.
- CORS e checagem de origem: W4.
- Checagem de papel na entrada do admin: a R18 diz que não há; a permissão por rota é da W8.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W2-AC1 | R1 da #136: o cookie da sessão, com seus atributos, dura 30 dias | os cenários que a R1 cita |
| W2-AC2 | R2: a sessão é estendida depois de 15 dias, e não antes | os cenários que a R2 cita |
| W2-AC3 | R3 e R4: `GET /me` e o sign-out | os cenários que a R3 e a R4 citam |
| W2-AC4 | R16 e R17: uma sessão para os dois apps, e a volta à página pedida | os cenários que a R16 e a R17 citam, no navegador |
| W2-AC5 | R19 e R20: sair no admin ou no site encerra os dois | os cenários que a R19 e a R20 citam, no navegador |
| W2-AC6 | R18: nenhuma checagem de papel na entrada do admin | o cenário que a R18 cita |

## Roteiro de demo

1. Entrar pelo site e abrir o admin em outra aba: já está dentro.
2. Nas ferramentas do navegador, ler o cookie da sessão: `HttpOnly`, `SameSite=Lax`, 30 dias.
3. Sair pelo site: o admin, recarregado, vai ao sign-in.
4. Entrar de novo e sair pelo admin: o site, recarregado, não tem mais sessão.

## Itens abertos

- O nome e o domínio do cookie em produção dependem de `AUTH_COOKIE_DOMAIN`; a auditoria desses valores é da W11.
