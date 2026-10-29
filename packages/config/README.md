# @tc96/config

Configuração compartilhada do monorepo.

- `tsconfig.base.json`: as flags que todo pacote estende (sem `paths`, MONO-05).
- `tsconfig.react.json`: a base mais JSX e DOM, para os apps React.

```json
{ "extends": "@tc96/config/tsconfig.base.json", "include": ["src"] }
```
