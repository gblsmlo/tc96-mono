# @tc96/admin

TanStack Start em Feature-Based Architecture. Lê e grava o domínio no api por Eden, sempre de dentro de server functions, para que o endereço do api e o cookie da sessão nunca cheguem ao navegador.

## Rotas

```
src/routes/
  __root.tsx                        o documento e as superfícies de erro e de não encontrado
  _app.tsx                          a guarda: sem sessão vai ao login, sem workspace ao /onboarding, sem acesso ao /no-access
  _app/index.tsx                    leva ao workspace da sessão
  _app/$slug.tsx                    o workspace: o slug da URL precisa ser o da sessão, senão não encontrado
  _app/$slug/tasks/index.tsx        a lista de tarefas, com filtros, etiqueta e visões salvas na URL
  _app/$slug/tasks/$id.tsx          a tarefa, com checklist, documentos, vínculos, etiquetas e atividade
  _app/$slug/agenda/index.tsx       a agenda por janela de datas
  _app/$slug/agenda/$id.tsx         o compromisso, com documentos, vínculos, etiquetas e atividade
  _app/$slug/notes/index.tsx        as notas
  _app/$slug/notes/$id.tsx          a nota, com a ação de excluir
  _app/$slug/settings/index.tsx     a navegação das configurações
  _app/$slug/settings/profile.tsx   o perfil
  _app/$slug/settings/preferences.tsx  tema, tamanho da fonte e links sublinhados, por dispositivo
  _app/$slug/settings/workspace.tsx o nome do workspace
  _app/$slug/settings/members.tsx   os membros e seus papéis
  _app/$slug/settings/tags.tsx      o catálogo de etiquetas
  onboarding.tsx                    a criação do primeiro workspace
  no-access.tsx                     o acesso arquivado ou não resolvido
  api/auth.$.ts                     o proxy do Better Auth (`/api/auth/*`) para o api
```

## Features

```
src/features/
  core/          o que mais de uma feature usa: problemas do api, mensagens pt-BR, QueryClient, superfícies de erro
  auth/          a guarda das rotas, o proxy de autenticação, o logout
  workspaces/    onboarding, workspace e membros
  tasks/         tarefas e checklist
  agenda/        compromissos
  notes/         notas
  documents/     documentos de uma tarefa ou de um compromisso
  activity/      a trilha de atividade de um registro
  record-links/  vínculos entre tarefas e compromissos
  tags/          o catálogo e as etiquetas de um registro
  saved-views/   visões salvas de uma coleção
  preferences/   preferências do dispositivo
  shell/         o layout do app e a navegação
```

- **A rota compõe e carrega** (`REACT-ARCH-09`): os loaders aquecem o cache e os componentes leem com `useSuspenseQuery`.
- **A rota importa a feature só pelo barrel** (`index.ts`, `REACT-ARCH-05`).
- **Os tipos vêm de dois lugares, sem nenhum escrito à mão:** as respostas, do `type App` do api; os contratos, de `@tc96/<nome>/contract`, sempre com `import type`, e as regras de escrita de `@tc96/<nome>/contract/query`.
- **O que só roda no servidor** (`createApiClient`, `serverEnv`) sai de `features/core/server`, que só uma server function ou uma rota de servidor importa. O barrel `features/core` não o exporta, e o build confere que nem os nomes nem os valores chegam ao pacote do navegador.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `API_URL` | o endereço do api, lido só no servidor |
| `WEB_URL` | para onde o login e o logout levam o visitante |
| `AUTH_PROXY_SECRET` | opcional; o mesmo valor do api. O proxy envia o endereço do cliente com ele, e o api só confia nesse endereço assim |

## Rodando

```bash
cp .env.example .env     # API_URL, WEB_URL, AUTH_PROXY_SECRET
bun run dev              # :4000
bun run build && bun run start
```
