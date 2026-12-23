# Desktop · A janela com o admin

O app é opcional (decisão [0020](../../docs/decisions/0020-optional-native-apps.md)). As provas automáticas rodam com `bun run --filter '@tc96/desktop' rust:test`, fora do `bun run check` e da CI do pull request.

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| DESKTOP-WINDOW-01 | Uma versão de entrega só compila com os endereços do admin e do site em `https` | automated | unit | critical | security | `apps/desktop/src-tauri/src/tests.rs::a_release_takes_only_an_https_address` |
| DESKTOP-WINDOW-02 | O admin e o site abrem na janela; qualquer outro site abre no navegador do sistema | automated | unit | critical | security | `apps/desktop/src-tauri/src/tests.rs::any_other_site_opens_in_the_browser` |
| DESKTOP-WINDOW-03 | Um link que não é da web (`file:`, `javascript:`, `ssh:`) não abre em lugar nenhum | automated | unit | critical | security | `apps/desktop/src-tauri/src/tests.rs::a_link_that_is_not_of_the_web_opens_nowhere` |
| DESKTOP-WINDOW-04 | Nenhuma permissão do sistema é dada a uma página | automated | unit | critical | security | `apps/desktop/src-tauri/src/tests.rs::no_capability_gives_a_page_access_to_the_system` |
| DESKTOP-WINDOW-05 | Sem o admin no ar, a janela mostra o aviso, e "Tentar de novo" abre o admin quando ele volta | manual | e2e | high | regression | à mão, no Linux, com sites de teste, em 2026-12-23 |
| DESKTOP-WINDOW-06 | A pessoa entra pelo site, cai no admin, fecha o app, abre de novo e continua na conta | manual | e2e | critical | smoke | à mão, no Linux, com sites de teste, em 2026-12-23 |

## Lacunas

- DESKTOP-WINDOW-05 e 06 ainda não foram executados com o admin de verdade, nem em Windows e macOS.
