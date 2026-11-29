# @tc96/env-leak-check

Prova que nenhuma variável de servidor chega ao bundle do navegador. Constrói `@tc96/admin` e `@tc96/web` com cada variável de servidor (`SERVER_CANARIES` em `src/leaks.ts`) valendo um texto que nenhuma configuração real tem, e procura esses textos nos arquivos de cliente (`apps/admin/.output/public`, `apps/web/dist`). Sai com 1 e nomeia a variável e o arquivo quando acha um.

- Rodar: `bun run --filter '@tc96/env-leak-check' check`. Não faz parte de `bun run check`, porque constrói as duas apps.
- Uma variável de servidor nova entra em `SERVER_CANARIES`.
