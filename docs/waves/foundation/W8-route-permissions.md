Status: Draft

# W8: Permissão por rota

## Resultado

Uma rota do admin que a pessoa não pode abrir é barrada antes de carregar, e toda rota da api declara a permissão que exige.

## Issues

Fecha #117.

## Estado de hoje

- Na api, o macro `permission` responde 401 sem sessão e 403 sem a permissão ou sem organização ativa (`packages/auth/api/src/auth-plugin.ts`).
- No admin, a guarda das rotas privadas só confere a sessão. A falta de permissão aparece depois, quando a api responde 403 e a página de erro mostra `NoPermission`.
- O menu do admin mostra todas as entradas, qualquer que seja o papel.
- O cenário `AUTHZ-DENY-07` não tem prova (#117).

## Em escopo

- Uma tabela única que diz, por rota do admin, a permissão exigida, lida pela guarda e pelo menu.
- A guarda da rota privada barra antes do loader quando o papel não concede a permissão.
- O menu esconde a entrada que a pessoa não pode abrir.
- Na api, um teste que percorre o inventário de rotas e falha para uma rota sem `auth` ou `permission` declarado, fora de uma lista de rotas públicas.
- A prova do `AUTHZ-DENY-07`.

## Fora de escopo

- Papéis novos e workspaces: [W7](W7-workspaces-and-admin.md).
- Permissão por registro (quem pode editar esta task): o scaffold só tem permissão por recurso e ação.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W8-AC1 | Um `member` que abre a URL de uma rota que não pode ver chega à tela de sem permissão sem que a api seja chamada | navegador, lendo as requisições |
| W8-AC2 | O menu de um `member` não mostra a entrada dessa rota | navegador |
| W8-AC3 | A api continua recusando com 403 a mesma ação, mesmo que o cliente seja contornado | integração |
| W8-AC4 | Uma rota nova da api sem `auth` nem `permission` falha em um teste | o teste do inventário de rotas |
| W8-AC5 | Uma rota nova do admin sem linha na tabela de permissões falha em um teste | o teste de rotas do admin |
| W8-AC6 | `AUTHZ-DENY-07`: um 403 ao concluir uma task mostra o motivo ao lado da caixa, sem trocar a tela | navegador |

## Roteiro de demo

1. Entrar como `member` e abrir a URL de usuários: a tela de sem permissão aparece, e a aba de rede não mostra chamada à api.
2. Entrar como `owner`: a rota abre e o menu a mostra.

## Itens abertos

—
