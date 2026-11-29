# @tc96/dev-proxy

Proxy local com o layout de hosts da produção: a web no domínio, o admin em `app.` e a api em `api.`, todos em `APP_DOMAIN` (padrão `tc96.localhost`). Mantém o `Host` e repassa WebSockets, então o HMR dos servidores de dev funciona por ele.

- Rodar: `bun run --filter '@tc96/dev-proxy' dev`, com `bun run dev` já de pé.
- Variáveis (todas com padrão): `APP_DOMAIN`, `EDGE_PORT` (80), `WEB_UPSTREAM` (`http://localhost:3000`), `ADMIN_UPSTREAM` (`http://localhost:4000`), `API_UPSTREAM` (`http://localhost:3001`).
