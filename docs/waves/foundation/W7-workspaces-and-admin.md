Status: Approved

# W7: Workspaces e admin

## Resultado

Uma organização tem workspaces com os seus membros, e existe um admin da plataforma que lista e bane pessoas de qualquer organização.

## Issues

Nenhuma issue aberta cobre isto.

## Estado de hoje

- O plugin `organization` roda sem teams (`packages/auth/config/src/create-auth.ts`).
- Os statements de `team` já estão copiados em `packages/auth/schemas/src/access/statements.ts`, sem uso.
- "Admin" hoje é só o papel `admin` dentro de uma organização. O plugin `admin` do Better Auth, que dá um papel acima das organizações, não é usado.
- "Workspace" já é um nome usado no código para outra coisa: o layout `workspace-layout.tsx` e o store lido com `useWorkspace`, nos dois clientes.

## Decisões em aberto

| # | Pergunta | Quem decide | Resposta | Data |
| --- | --- | --- | --- | --- |
| 1 | Workspace é o `team` do Better Auth, com outro nome, ou uma tabela própria do scaffold? | dono | É o `team` do Better Auth: os teams ligados no plugin `organization`. "Workspace" na interface, `team` no código, com os nomes do Better Auth. | 2026-12-16 |
| 2 | Um dado de tenant (uma task) pertence à organização ou a um workspace? Se for a um workspace, o isolamento do banco muda. | dono | À organização. A RLS continua filtrando por `organization_id` e a W5 não reabre; o workspace é um agrupamento dentro da organização, filtrado pela api, não pelo banco. | 2026-12-16 |
| 3 | "Admin" é o papel `admin` da organização, que já existe, ou um admin da plataforma inteira, acima das organizações? | dono | Um admin da plataforma, pelo plugin `admin` do Better Auth, acima das organizações: lista e bane pessoas, encerra sessões. A personificação fica desligada na baseline. O papel `admin` da organização fica como está. | 2026-12-16 |
| 4 | O nome "workspace" fica com o conceito novo, e o layout e o store dos clientes mudam de nome? | dono | Sim. O layout de página `WorkspaceLayout`, `useWorkspace` e `WorkspaceProvider` de `@tc96/ui/layouts/workspace-layout`, e os dos dois clientes, passam a um nome de layout de página. | 2026-12-16 |

As decisões que valem além desta wave estão na [ADR 0015](../../architecture/decisions/0015-workspaces-as-teams-and-platform-admin.md).

## Em escopo

- Os teams do plugin `organization` ligados, com as tabelas `teams` e `team_members` numa migration nova. Quem cria um workspace entra nele, como quem cria a organização entra no workspace padrão que o Better Auth cria com ela.
- O plugin `admin` do Better Auth, com papéis próprios da plataforma (`admin` e `user`, os nomes do Better Auth): o `admin` lista as pessoas, lê uma, bane e desbane, lista e encerra sessões. Nenhum papel concede personificar nem trocar o papel da plataforma pela api; o primeiro admin da plataforma é dado por quem opera o banco.
- Os statements e os papéis, da organização e da plataforma, em `@tc96/auth-schemas/access`, com a matriz conferida por teste contra o Better Auth.
- No admin: a tela "Workspaces" (listar, criar, renomear, apagar, pôr e tirar membros, conforme o papel) e a tela "Plataforma" (listar as pessoas, banir e desbanir), que mostra "Sem permissão" a quem não é admin da plataforma.
- O layout de página renomeado para `PageLayout`, `PageProvider` e `usePage` em `@tc96/ui/layouts/page-layout` e nos dois clientes.
- Os cenários em `test-cases/`.

## Fora de escopo

- Cobrança, planos e limites por organização.
- Um dado de tenant (uma task) pertencer a um workspace: a decisão 2 o deixa na organização.
- Esconder do menu a entrada que a pessoa não pode abrir, e barrar a rota do admin antes de carregar: [W8](W8-route-permissions.md).
- Apagar uma organização.
- Convidar direto para um workspace, o workspace ativo da sessão e a personificação.
- Uma tela para dar o papel de admin da plataforma.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W7-AC1 | Um `owner` ou `admin` cria, renomeia e apaga um workspace da organização ativa, e entra no que cria; um `member` não faz nenhum dos três | integração |
| W7-AC2 | Um `owner` ou `admin` põe num workspace e tira dele um membro da organização; quem não é membro da organização não entra; um `member` não põe nem tira ninguém | integração |
| W7-AC3 | Os workspaces e os membros de workspace que alguém vê são só os da organização ativa, e um workspace de outra organização, pedido pelo id, é recusado | integração, com duas organizações |
| W7-AC4 | No admin, um `owner` cria um workspace, põe nele um membro e o vê na lista; um `member` vê os workspaces sem os controles | navegador e integração |
| W7-AC5 | Um admin da plataforma lista as pessoas de todas as organizações e bane uma: ela não entra mais e as sessões dela acabam; desbanida, entra de novo | integração e navegador |
| W7-AC6 | Quem não é admin da plataforma, `owner` de organização incluído, recebe 403 nas rotas `/admin/*`; ninguém personifica nem troca o papel da plataforma pela api, nem o admin da plataforma; o cadastro não dá o papel | integração |
| W7-AC7 | Os statements e os papéis da organização e da plataforma vêm só de `@tc96/auth-schemas/access`, e a matriz é conferida por teste contra o que o Better Auth responde | unidade e integração |
| W7-AC8 | O layout de página se chama `PageLayout` (`PageProvider`, `usePage`) em `@tc96/ui` e nos dois clientes, e um teste falha se `WorkspaceLayout`, `useWorkspace` ou `WorkspaceProvider` voltar | unidade |

## Roteiro de demo

1. Subir o banco e os apps (`bun run dev`). Cadastrar a pessoa A pela web, confirmar o e-mail pelo log da api, criar a organização no onboarding do admin.
2. Em "Workspaces", criar "Vendas": A aparece como membro dele. Renomear para "Comercial".
3. Convidar a pessoa B como `member` e aceitar o convite. De volta em "Workspaces", pôr B em "Comercial"; tirar B.
4. Entrar como B: "Workspaces" lista "Comercial" sem os botões de criar, renomear, apagar, pôr e tirar.
5. Como B, abrir "Plataforma": a tela mostra "Sem permissão".
6. Dar a A o papel de admin da plataforma, como quem opera o banco: `docker compose exec -T db psql -U postgres tc96 -c "update users set role = 'admin' where email = '<e-mail de A>'"`. A sai e entra de novo.
7. Como A, abrir "Plataforma": a lista mostra A e B. Banir B. Em outra janela, B perde a sessão e não consegue entrar.
8. Desbanir B: B entra de novo.

## Itens abertos

- Esta wave tem 8 critérios, o teto. O renome do layout não virou wave própria porque coube num critério.
- O seletor do shell do `@tc96/ui` (`WorkspaceSwitcher`, `ShellWorkspace`) troca a organização ativa e ainda usa a palavra "workspace": a decisão 4 nomeou só o layout de página.
