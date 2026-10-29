# @tc96/config

Configuração compartilhada do monorepo.

- `tsconfig.base.json`: as flags que todo pacote estende (sem `paths`, MONO-05).
- `tsconfig.react.json`: a base mais JSX e DOM, para os apps React.

```json
{ "extends": "@tc96/config/tsconfig.base.json", "include": ["src"] }
```

## Build

- `@tc96/config/build/bun`: `buildBunApp`, `Bun.build` com `target: 'bun'` e `root: src`, saída em `<app>/dist`. Para servidores Bun (api).
- `@tc96/config/build/vite`: `buildViteApp`, `createBuilder` do `vite-plus` (o que o `vp build` usa), lendo o `vite.config.ts` do app (admin). Fica num subpath próprio para que quem usa só o Bun não carregue o Vite; `vite-plus` é peer opcional.

Cada app tem um `build.ts` fino, com só o que é dele:

```ts
import { buildBunApp } from '@tc96/config/build/bun'

export const buildApi = (outdir?: string) =>
  buildBunApp({ dir: import.meta.dir, entrypoints: ['src/index.ts', 'src/db/migrate.ts'], outdir })

if (import.meta.main) await buildApi()
```
