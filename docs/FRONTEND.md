# Frontend

Status: draft · Applies to: ...

<!-- This project's client apps: where each layer and each piece of state lives here. The layers, the roles and what runs where are defined in the docs linked below, never here. -->

## Client apps

<!-- Single app: one row. Monorepo: one row per client app, also listed in STRUCTURE.md. -->

| App | Serves whom | Capabilities it serves | Layouts |
|---|---|---|---|

## Layers

<!-- Where each role of the data flow lives in this project. Roles: Data Flow § 2; with a BFF, Data Flow, BFF § 1. Folder tree of a client app: Feature Architecture § 8.2; its feature folder: React feature folder. -->

| Role | Lives in |
|---|---|
| Route | ... |
| Feature | ... |
| Application action | ... |
| Server boundary | ... |
| Service | ... |

## Server, client or both

<!-- BFF only. One row per kind of file that departs from Data Flow, BFF § 4. -->

| Code | Runs on |
|---|---|

## Data and state

<!-- One owner and one place per piece of state. Which storage fits: STORAGE.md; every stored key goes in its registry. -->

| State | Owner | Kept in |
|---|---|---|
| server state | ... | ... |
| the resource on screen | ... | ... |
| the view of it: filters, sort, page, tab, open item | ... | ... |
| form state | ... | ... |
| UI state shared by a frame | ... | ... |
| optimistic state | ... | ... |
| device preferences | ... | ... |
| state of one visit in one tab | ... | ... |
| a preference the server needs to render | ... | ... |
| the session | ... | ... |

## See also

- Security of the client: [SECURITY.md](SECURITY.md)
- Who retries, timeouts, failed states: [RELIABILITY.md](RELIABILITY.md)
- Test level of each unit: [TESTING.md](TESTING.md)

## Decisions in force

| Decision | Doc |
|---|---|
| Layers, contract, reconcile | [Data Flow](foundations/data-flow.md#2-layers-and-the-trust-boundary) |
| Server functions, queries, mutations, server or client | [Data Flow, BFF](foundations/data-flow-bff.md) |
| Client app tree | [Feature Architecture § 8.2](foundations/feature-architecture.md#82-client-app-appsweb-appsadmin) |
| Feature folder: barrel, aliases, the route composes | [React feature folder](stack/react/react-feature-folder.md) |
| Query params | [TanStack Router](stack/typescript/tanstack-router.md), the skill `tanstack-router` (`TSR-SEARCH-*`) |
