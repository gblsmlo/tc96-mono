# 0020. Mobile em React Native e desktop em Tauri, opcionais por projeto

Status: accepted · Date: 2026-12-23 · Supersedes: — · Superseded by: —

## Context

A visão excluía apps nativos. O dono decidiu, em 2026-12-23, que o scaffold os
cobre e que cada projeto escolhe se os leva.

O Tauri 2 e o React Native se sobrepõem no celular: os dois geram iOS e Android.
O Tauri mostra uma página web numa webview; o React Native desenha componentes
nativos e não usa o `@tc96/ui`, que depende de DOM e CSS.

## Decision

- `apps/mobile` é React Native com Expo, só para iOS e Android.
- `apps/desktop` é Tauri 2, só para Windows, macOS e Linux. O alvo mobile do
  Tauri não é ligado.
- Os dois são `kind: app` e opcionais: um projeto leva nenhum, um ou os dois.
- A primeira entrega do desktop abre o admin pelo endereço dele, sem plugin de
  autenticação e sem acesso nativo liberado para a página remota.
- O mobile chama a api direto, com o plugin Expo do Better Auth.
- `react` e `react-dom` ficam na versão embutida no React Native do Expo em uso.

## Options considered

| Option | For | Against |
|---|---|---|
| Tauri no desktop e no celular | uma interface só | webview no celular, sem componentes nativos |
| React Native no celular e no desktop | uma linguagem de interface nativa | o Expo não tem o desktop como alvo; não reaproveita o `@tc96/ui` |
| Um para cada (escolhida) | cada um no seu melhor alvo; o desktop reaproveita o admin | o mobile tem telas próprias |
| Desktop com telas próprias (SPA) | pode funcionar offline | repete as telas do admin, que dependem de funções de servidor |
| Plugin de Tauri para o Better Auth | login social por deep link | só existem plugins da comunidade |

## Consequences

- O desktop não funciona offline além de uma página de aviso.
- O React Native 0.88 embute o React 19.3.0, e o catálogo desceu de 19.3.1 para
  19.3.0. O React só sobe junto com o Expo.
- O mobile compartilha contratos e regras, nunca componentes; o `.oxlintrc.json`
  recusa `@tc96/ui` e `react-dom` em `apps/mobile`.
- O mobile, e o desktop se precisar, têm um `tsconfig` próprio.
- Os builds de loja e os instaladores ficam fora do job `moon` do pull request.

## Follow-up

| Change | Where | Tracked in |
|---|---|---|
| Login e lista de tarefas no mobile | `apps/mobile`, `packages/auth/config`, `apps/api` | — |
| Janela com o admin e página offline | `apps/desktop` | — |
| Escolha dos apps no início do projeto | `packages/tooling/template` | [W12](../waves/foundation/W12-init-ready.md) |
