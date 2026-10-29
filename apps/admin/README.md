# @tc96/admin

TanStack Start em Feature-Based Architecture. Lê os usuários do api por Eden, sempre de dentro de server functions, para que o endereço do api nunca chegue ao navegador.

## Estrutura

```
src/
  routes/
    __root.tsx              o documento e o cabeçalho
    index.tsx               redireciona para /users
    users.index.tsx         a lista: valida a busca, carrega, compõe
    users.$id.tsx           o detalhe: carrega, 404 vira tela de não encontrado
  features/
    users/
      api/
        api-client.ts       treaty<App do api>(API_URL); só no servidor
        list-users.ts       server function: valida com listUsersQuery, chama o api
        get-user.ts         server function: o usuário, ou null no 404
      components/
        users-list.tsx      uma página de usuários, com paginação
        user-detail.tsx     um usuário
      index.ts              a API pública da feature (REACT-ARCH-02)
  router.tsx
```

- **A rota compõe e carrega** (`REACT-ARCH-09`). Os componentes recebem os dados prontos.
- **A rota importa a feature só pelo barrel** (`index.ts`, `REACT-ARCH-05`).
- **Os tipos vêm de dois lugares, sem nenhum escrito à mão:**
  - as respostas, do `type App` do api;
  - os de usuário, de `@tc96/users/contract`, sempre com `import type`.
- **O client do api fica na feature** enquanto ela for a única a usá-lo. Na terceira feature que precisar dele, vai para `features/core/api` (`REACT-ARCH-08`).

## Rodando

```bash
cp .env.example .env     # API_URL
bun run dev              # :4000
bun run build && bun run start
```
