# Histórico do tc96-core

O tc96-core foi a fonte única do backend da fábrica, publicada no npm, até 2026-11-14, quando o dono decidiu que o tc96-mono é o template de partida (ADR-0007) e que o tc96-core seria apagado. Esta pasta guarda o que só existia lá, copiado do branch `feat/core-architecture` (commit `8b538c7`):

- `features/CORE-01-auth`, `CORE-02-consumer-check`, `CORE-03-auth-client`, `CORE-04-architecture`: specs e tarefas das features do tc96-core. Os caminhos citados nelas são relativos ao tc96-core.
- `AGENTS.md` e `README.md` do tc96-core no último estado.

As ADRs 0001 a 0006, o `ROADMAP.md` e a arquitetura (`CORE-ARCHITECTURE.md`) estão em `.specs/` desde a TPL-01. O código dos pacotes de auth e do tooling vive hoje em `packages/auth/*` e `packages/tooling/*`, copiado do commit `bed02db`.
