# Navegação · O layout de página

O layout compartilhado das telas é o de página (`PageLayout`, `PageProvider`, `usePage`). A palavra "workspace" passou a ser o `team` do Better Auth, e os nomes antigos do layout não voltam.

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| NAV-LAYOUT-01 | Nenhum código das apps ou dos pacotes usa os nomes antigos do layout | automated | unit | normal | regression | `packages/ui/test/page-layout-name.test.ts::the page layout keeps its name > no source of the apps or packages uses the old workspace names of the page layout` |
| NAV-LAYOUT-02 | O layout é servido como `@tc96/ui/layouts/page-layout`, com `PageLayout`, `PageNotice`, `PageProvider` e `usePage` | automated | unit | normal | regression | `packages/ui/test/page-layout-name.test.ts::the page layout keeps its name > the shared layout is served as @tc96/ui/layouts/page-layout` |
