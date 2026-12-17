Status: Approved

# W6: Organização, membros e convite

## Resultado

Quem se cadastra chega ao admin com uma organização, convida outra pessoa por e-mail e vê os membros com seus papéis.

## Issues

Nenhuma issue aberta cobre isto. A jornada 7 da #80 (convite) é provada aqui.

## Estado de hoje

- O plugin `organization` do Better Auth está ligado, com os papéis `owner`, `admin` e `member` e o controle de acesso de `@tc96/auth-schemas/access`.
- O cadastro não cria organização, e nenhuma tela de app cria uma: só os testes de navegador chamam `createOrganization`.
- Sem organização ativa, toda rota com permissão responde 403 `no-organization`, e o admin mostra "Sem permissão".
- A api aceita o convite, mas não há tela para convidar nem para aceitar.

## Em escopo

- A primeira organização de quem se cadastra. Como ela nasce é uma decisão em aberto, abaixo.
- No admin: ver a organização ativa e trocar para outra de que a pessoa é membro.
- No admin: convidar por e-mail com um papel, ver os convites pendentes, cancelar um.
- No site: a página que aceita ou recusa um convite, só para e-mail verificado.
- No admin: a lista de membros com o papel, trocar o papel e remover, conforme o que o papel de quem faz permite.
- Os cenários em `test-cases/`.

## Fora de escopo

- Workspaces dentro da organização: [W7](W7-workspaces-and-admin.md).
- Barrar a rota do admin antes de carregar: [W8](W8-route-permissions.md).
- Apagar uma organização e transferir a posse.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W6-AC1 | Quem acaba de se cadastrar abre o admin sem ver "Sem permissão" | navegador |
| W6-AC2 | Quem cria a organização é `owner` dela | integração |
| W6-AC3 | Um membro de duas organizações troca a ativa, e a lista de tasks muda junto | navegador |
| W6-AC4 | Um `owner` ou `admin` convida; um `member` não consegue | integração e navegador |
| W6-AC5 | Um e-mail não verificado não lista nem aceita convite | integração |
| W6-AC6 | Quem aceita o convite vira membro com o papel do convite | navegador |
| W6-AC7 | A lista de membros mostra só os da organização ativa | integração, com duas organizações |
| W6-AC8 | Trocar o papel e remover um membro obedecem à matriz de `ROLE_GRANTS` | integração |

## Decisões em aberto

| # | Pergunta | Quem decide | Resposta | Data |
| --- | --- | --- | --- | --- |
| 1 | A primeira organização nasce sozinha no cadastro, ou a pessoa passa por uma tela que pede o nome? | dono | Por uma tela de onboarding que pede o nome: depois de confirmar o e-mail e entrar, quem não tem organização cai nela, cria a organização e vira `owner` dela. | 2026-12-16 |
| 2 | Quem chega por um convite, sem conta, cria também uma organização própria? | dono | Não: quem se cadastra por um convite entra só na organização que convidou, sem organização própria; pode criar uma depois, pela tela de organização. | 2026-12-16 |

## Itens abertos

—
