Status: Draft

# W4: Origens aceitas pela api

## Resultado

A api responde ao site e ao admin, e recusa uma mudança que venha de qualquer outra origem.

## Issues

Fecha #142 (com #158, #159, #160). Os critérios são os da issue #136.

## Estado de hoje

- O CORS admite só a origem do site: `cors({ origin: webUrl ?? false, credentials: true })` em `apps/api/src/app.ts`.
- A checagem de origem existe só nas rotas do Better Auth (`/api/auth/*`), e é pulada com `NODE_ENV=test`.
- Nenhum teste lê um cabeçalho de CORS.

## Em escopo

- F6 da #136, regra R21: o CORS para as duas origens.
- Regra R22: a checagem de `Origin` em toda mudança da api, na frente de cada rota (#159).
- Os testes que provam cada regra (#160), sem depender de `NODE_ENV`.

## Fora de escopo

- Cabeçalhos de segurança dos apps (CSP, HSTS): W11.
- Origens de um terceiro app: o projeto decide quando tiver um.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W4-AC1 | R21 da #136: o CORS responde às origens do site e do admin, e a nenhuma outra | os cenários que a R21 cita, lendo os cabeçalhos |
| W4-AC2 | R22: uma mudança com `Origin` de fora é recusada em toda rota da api | os cenários que a R22 cita |
| W4-AC3 | Uma rota nova da api nasce com a checagem, sem que quem a escreve precise lembrar | um teste que percorre o inventário de rotas |
| W4-AC4 | A prova não é pulada em teste | o teste roda com a checagem ligada |

## Roteiro de demo

1. Com os apps de pé, criar uma task pelo admin: funciona.
2. Repetir a mesma requisição com `curl` e `Origin: https://evil.example`: a api recusa.
3. Fazer um preflight com a origem do admin e com uma de fora: só o primeiro recebe os cabeçalhos de CORS.

## Itens abertos

—
