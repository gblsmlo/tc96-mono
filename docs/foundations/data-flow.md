---
title: Data Flow
kind: foundation
version: 1.1.1
aliases:
  - Fluxo de dados
  - Data flow foundations
tags:
  - architecture
  - data-flow
  - contract
description: "How a user intent travels from a route to the service and back, tool-agnostic: the layers and the trust boundary, the contract (outcome, refusals, idempotency key, version), the read and write flows, the reconcile, the normative DF-* rules, and the theory that justifies each decision."
origin: tc96-claude
local-changes: []
defines: DF
---

# Data Flow

## Contents

- [1. What data flow decides](#1-what-data-flow-decides)
- [2. Layers and the trust boundary](#2-layers-and-the-trust-boundary)
- [3. The contract](#3-the-contract)
- [4. Read flow](#4-read-flow)
- [5. Write flow](#5-write-flow)
- [6. Reconcile](#6-reconcile)
- [7. Form states](#7-form-states)
- [8. Shapes and the docs that apply](#8-shapes-and-the-docs-that-apply)
- [9. Normative rules (`DF-*`)](#9-normative-rules-df-)
- [10. Antipatterns](#10-antipatterns)
- [11. Per-feature declaration](#11-per-feature-declaration)
- [12. Skill contract](#12-skill-contract)
- [13. Foundations](#13-foundations)
- [14. Lineage](#14-lineage)
- [15. Versions](#15-versions)
- [References](#references)

This note decides **how data moves between the person and the source of truth**: which layer receives an intent, where trust starts, what every answer looks like, how a write is made safe to repeat, how the screen reconciles with the server, and why. It is a discipline parallel to [Feature Architecture](feature-architecture.md): that note decides where code lives and who imports whom; this one decides what flows through it. It is normative: rules carry `DF-*` IDs, and the tool notes add `DF-BFF-*` and `DF-MONO-*`.

This note names roles, never libraries. The tools are fixed by its two companions:

| Companion | Fixes |
|---|---|
| [bff.md](data-flow-bff.md) | the client side when the app's server is the client's only door to the API: TanStack Start server functions, TanStack Query, Zod |
| [monorepo.md](data-flow-monorepo.md) | the shared contract and the service side when the contract lives in a package: `packages/core/<c>`, the API route, refusals to statuses |

Projects do not copy these notes. A project names the version it follows (§ 15) and cites the rules by ID.

**What it does not repeat.** Each neighbor owns its rules, and this note cites them by ID:

| Question | Owner |
|---|---|
| where each unit lives, the layers inside a vertical, who imports whom (`ARCH-*`, `ARCH-APP-*`) | [Feature Architecture](feature-architecture.md) |
| what crosses the server boundary, who owns rule, shape and journey (`BFF-*`) | Fronteira do BFF |
| the files of a TanStack Start feature and the data flow by example | the skill `feature-scaffold`, `tanstack-start/layers.md` |
| timeout values, the retrying layer, failure modes of a project | the project's `docs/RELIABILITY.md` |
| controls and trust boundaries of a project | the project's `docs/SECURITY.md` |
| the test level of each unit of the flow | the project's `docs/TESTING.md`, "By layer of the vertical" |
| the kinds of schema, where each lives, what derives from what, input and output allow-lists (`SCH-*`) | [Schema First](schema-first.md) |

---

## 1. What data flow decides

Every screen that changes data answers the same six questions. Left unanswered, each one is answered by accident, differently in each feature:

1. **Where is the truth?** The service. Everything before the trust boundary is a copy or a guess (`DF-04`).
2. **Where does trust start?** At the server boundary. Everything the client sends is re-checked there (`DF-02`).
3. **What can an answer be?** A value, a declared refusal, or a failure. Nothing else (`DF-08`).
4. **What if the answer never arrives?** The write is safe to send again, because it carries an idempotency key (`DF-06`, `DF-07`).
5. **What if someone else changed it first?** The write carries the version the person saw, and the service refuses a stale one (`DF-05`).
6. **What does the screen show meanwhile, and after?** A predicted state, marked pending, that always ends replaced by the server's or rolled back (`DF-10`, `DF-11`).

---

## 2. Layers and the trust boundary

`route → feature → application action → server boundary → service`

Each layer calls only the next one. None calls back, none skips one (`DF-01`).

```mermaid
flowchart TB
  url(["A URL"])

  subgraph before["Before the trust boundary"]
    route["Route<br/>parses and validates URL params<br/>guards access, loads initial data<br/>never: business rules, writes"]
    feature["Feature<br/>screens and form, local UI state<br/>shows the optimistic view<br/>never: calls the server boundary or the service"]
    action["Application action<br/>one client use case<br/>optimistic change, reconcile or roll back<br/>never: renders UI, decides business rules"]
  end

  subgraph after["From the trust boundary on"]
    boundary["Server boundary<br/>re-validates input<br/>authenticates, forwards identity<br/>maps answers to the outcome<br/>never: business rules, internal errors leaked"]
    service["Service<br/>rules, authorization, invariants<br/>idempotency, canonical state and version<br/>never: knows the UI"]
  end

  url --> route
  route -- "initial data" --> feature
  feature -- "user intent" --> action
  action -- "untrusted input" --> boundary
  boundary -- "authenticated command" --> service

  classDef untrusted fill:#dbeafe,stroke:#1d4ed8,color:#1e3a8a
  classDef trusted fill:#dcfce7,stroke:#15803d,color:#14532d
  class route,feature,action untrusted
  class boundary,service trusted
```

| Layer | Owns | Receives | Returns | Must not |
|---|---|---|---|---|
| Route | URL entry: parse and validate params, guard access, load initial data, pick the feature | URL, session | the feature with its initial data | hold business rules or write |
| Feature | one user capability: screens, form, local UI state, the optimistic view | initial data, props | intents, handed to an application action | call the server boundary or the service |
| Application action | one client use case: shape the command, apply the optimistic change, call the boundary, reconcile or roll back | a typed intent | a typed outcome | render UI or decide business rules |
| Server boundary | the trust boundary: re-validate, authenticate, forward identity, key and version, map each answer to the outcome | untrusted input | an outcome (§ 3) | hold business rules or leak internal errors |
| Service | rules and persistence: authorization against the object, invariants, idempotency, versioning | an authenticated command | canonical state with its version, or a declared refusal | know about the UI or the shape of a screen |

**Authorization belongs to the service.** The boundary proves who is calling; the service decides whether that person may act on that object (`BFF-01`). A check in the client decides what is shown, never what is allowed.

---

## 3. The contract

Defined once, consumed by both sides. The examples are TypeScript types for illustration. Where each schema lives, how the others derive from it and what an input and an output may hold are [Schema First](schema-first.md)'s (`SCH-*`).

### Input

One schema per command. The client parses with it for feedback; the server boundary parses with it again, and that parse is the one that counts (`DF-02`).

```ts
type RenameProjectInput = {
  id: string
  name: string            // 1..80 chars, trimmed
  expectedVersion: number // the version the person saw
}
```

### Outcome

Every call ends in exactly one of three classes (`DF-08`):

| Class | Means | Who handles it | Examples |
|---|---|---|---|
| **Value** | the service applied or read; here is the canonical state with its version | the action replaces the optimistic state | the renamed project, version 8 |
| **Refusal** | the service said no, for a reason the contract declares | the screen, with one reaction per refusal | `forbidden`, `not_found`, `conflict`, `already_archived` |
| **Failure** | no trustworthy answer: the input broke the contract, the service could not be reached, or something unexpected happened | the action rolls back; the error surface of the screen | `invalid`, `unavailable`, `unexpected` |

A refusal is a value the screen renders. A failure is thrown, or its equivalent in the tool. The tool notes fix the encoding (a tagged union, literal strings, a thrown error); the three classes and their meaning do not change.

### Refusals

A closed list per command, declared in the contract (`DF-09`). Four are common to every command; the rest are the command's business refusals.

| Refusal | Raised by | Means |
|---|---|---|
| `unauthenticated` | the server boundary | no valid session; the route's guard sends the person to sign in |
| `forbidden` | the service | this person may not act on this object |
| `not_found` | the service | the object does not exist, or the person may not know it exists |
| `conflict` | the service | the `expectedVersion` is not the current one: someone changed it first |
| `<domain refusal>` | the service | a business "no" the command declares, such as `already_archived` |

### Failures

| Failure | Means | Reaction |
|---|---|---|
| `invalid` | the input failed the contract at the boundary. The client parsed with the same schema, so this is drift or tampering, not a mistake of the person | roll back; generic error; log it |
| `unavailable` | a timeout, a 5xx, or the same key still running at the service | roll back, or retry with the **same** key (`DF-12`) |
| `unexpected` | anything else | roll back; generic error |

### Idempotency key

A unique opaque value (a UUID) that names one intent (`DF-06`):

- created **once per intent**, before the first attempt;
- carried by **every attempt** of that intent, so a retry sends the same key;
- a **new intent** (the person submits again) gets a new key. The version then protects against applying it twice: the second write carries a stale `expectedVersion` and is refused as `conflict` (`DF-05`).

The service applies a key once (`DF-07`):

| The service receives… | It answers |
|---|---|
| a key it has not seen | applies the command, stores the key with the answer, in one transaction |
| a key it has applied, same payload | the stored answer, without applying again |
| a key whose first request is still running | `unavailable` |
| a key it has seen with a different payload | `invalid` |
| a write with no key | `invalid` |

```ts
type Command<I> = { input: I; idempotencyKey: string }
```

### Version

Every state the service returns carries a version that grows with each write (`DF-04`). Two uses:

- **Writes** send the version the person saw (`expectedVersion`); a mismatch is refused as `conflict`, never overwritten (`DF-05`).
- **The screen** keeps the highest version it has shown and discards any answer older than it (`DF-11`). Answers can arrive out of order; the version, not the arrival time, orders them.

```ts
const isStale = (shown: number, received: number) => received < shown
```

---

## 4. Read flow

`route → loader → boundary → service → cache → screen`

| Step | Layer | Does | On a refusal or failure |
|---|---|---|---|
| 1. Parse | Route | validates params and search; defaults a missing value, catches a malformed one | a malformed URL renders the route's error state |
| 2. Load | Route | asks the application action for the data before the screen renders | — |
| 3. Read | Server boundary → service | authenticates, reads the canonical state with its version | `forbidden`, `not_found` become values; a failure is thrown |
| 4. Render | Feature | one page per state: the value, empty, `forbidden`, `not_found`, pending, failed | the failed state offers to try again |

A read never writes (`DF-14`) and is safe to retry: it needs no key.

---

## 5. Write flow

`form → optimistic mutation → server boundary → service → reconcile`

```mermaid
sequenceDiagram
  participant F as Feature (form)
  participant A as Application action
  participant B as Server boundary
  participant S as Service
  Note over F: 1. Form
  F->>F: collect input, parse with the shared schema
  Note over F: invalid: field errors, nothing is sent
  F->>A: intent (input + idempotency key)
  Note over A: 2. Optimistic mutation
  A->>A: snapshot, apply the predicted state, mark pending
  A->>B: input + key + expected version
  Note over B: 3. Server boundary
  B->>B: re-validate, authenticate
  B-->>A: on failure: unauthenticated, invalid
  B->>S: command + identity + key + expected version
  Note over S: 4. Service
  S->>S: authorize, check version, enforce rules, apply once per key
  S-->>B: canonical state + version, or a refusal
  B-->>A: the outcome
  Note over A: 5. Reconcile
  A-->>F: value: the server's state replaces the optimistic one
  A-->>F: refusal or failure: roll back and tell the person
  A-->>F: older than shown: discard
```

| Step | Layer | In | Out | Refusals and failures |
|---|---|---|---|---|
| 1. Form | Feature | the person's input | a parsed intent with a new key | field errors; nothing is sent |
| 2. Optimistic mutation | Application action | the intent | snapshot of the previous state; predicted state applied, marked pending | — |
| 3. Server boundary | Server boundary | input, key, version | a re-validated, authenticated command | `unauthenticated`, `invalid` |
| 4. Service | Service | command, identity, key, expected version | canonical state and new version | `forbidden`, `not_found`, `conflict`, domain refusals, `unavailable` |
| 5. Reconcile | Application action | the outcome | § 6 | § 6 |

The service returns the state the write produced, so the screen needs no extra read to confirm it (`DF-14`). Views that depend on it are refreshed.

---

## 6. Reconcile

```mermaid
flowchart TB
  result(["An outcome arrives"])
  stale{"Older than the shown version?"}
  cls{"Which class?"}
  code{"Which refusal?"}

  discard["Discard"]
  replace["Replace the optimistic state with the server's<br/>refresh dependent views"]
  denied["Roll back<br/>sign in, or show the denial"]
  conflict["Roll back, refetch<br/>tell the person the data changed"]
  notFound["Roll back<br/>remove the item, tell the person"]
  domain["Roll back<br/>the command's own message"]
  failure["Roll back<br/>generic error; retry only unavailable, same key"]

  result --> stale
  stale -- yes --> discard
  stale -- no --> cls
  cls -- value --> replace
  cls -- refusal --> code
  cls -- failure --> failure
  code -- "unauthenticated, forbidden" --> denied
  code -- "conflict" --> conflict
  code -- "not_found" --> notFound
  code -- "domain refusal" --> domain

  classDef discarded fill:#f1f5f9,stroke:#475569,color:#1e293b
  classDef confirmed fill:#dcfce7,stroke:#15803d,color:#14532d
  classDef rolledBack fill:#fef3c7,stroke:#b45309,color:#78350f
  class discard discarded
  class replace confirmed
  class denied,conflict,notFound,domain,failure rolledBack
```

| Outcome | Screen |
|---|---|
| value | replace the optimistic state with the server's; refresh dependent views |
| `unauthenticated` | roll back; the guard sends the person to sign in |
| `forbidden` | roll back; show the denial |
| `conflict` | roll back; refetch; tell the person the data changed |
| `not_found` | roll back; remove the item; tell the person |
| domain refusal | roll back; the message the command declares |
| `invalid`, `unexpected` | roll back; generic error |
| `unavailable` | roll back, or retry with the same key at the one retrying layer |
| older than the shown version | discard |

Every optimistic state ends in one of these rows (`DF-10`).

---

## 7. Form states

A form that writes is a small state machine. Each state has one look on screen, and no state is left without an exit.

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> pending: submit (parsed)
  idle --> idle: submit (field errors)
  pending --> confirmed: value
  pending --> rolled_back: refusal or failure
  pending --> conflict: conflict
  conflict --> idle: refetched
  rolled_back --> idle: edit or try again
  confirmed --> idle: next edit
```

| State | On screen |
|---|---|
| `idle` | the form, editable |
| `pending` | the predicted state, marked pending; the submit control disabled |
| `confirmed` | the server's state; a short confirmation |
| `rolled_back` | the previous state; the message of the refusal or failure beside the control |
| `conflict` | the previous state; "this changed since you opened it", then the fresh data |

---

## 8. Shapes and the docs that apply

"BFF" and "monorepo" are independent choices. Each companion owns one of them.

| Shape | Read |
|---|---|
| single app, no BFF | this note; the tools come from the project's `docs/FRONTEND.md` |
| single app with a BFF | this note + [bff.md](data-flow-bff.md); the contract lives where the project's `ARCHITECTURE.md` says |
| monorepo, no BFF | this note + [monorepo.md](data-flow-monorepo.md); the client translates answers in its `lib/` (monorepo.md § 7) |
| monorepo with a BFF | this note + [monorepo.md](data-flow-monorepo.md) + [bff.md](data-flow-bff.md) |

**Precedence.** A companion decides tools, files and encodings. This note decides behavior: the classes of outcome, the refusals, the key, the version, the reconcile. A companion that encodes a behavior differently says so in its "Foundations → here" table; it never changes the behavior.

**Over a project's docs.** On the behavior of a read or a write and the status of each outcome, this note and its companions win over a project's docs (`RELIABILITY.md`, `SECURITY.md`, `BACKEND.md`, `FRONTEND.md`). A project doc applies them and cites the IDs; it never restates a table of this note. It decides only what "What it does not repeat" leaves to it, such as timeout values and the retrying layer.

---

## 9. Normative rules (`DF-*`)

A finding cites the ID, the file and the line. It does not paraphrase the rule.

| ID | Rule | Severity | Verification |
|---|---|---|---|
| `DF-01` | Each layer **MUST** call only the next one. A feature reaches the server only through an application action, never the boundary or the service. | critical | lint (import check), review |
| `DF-02` | The server boundary **MUST** parse every input with the shared contract. Client validation is feedback, never a guard. | critical | test (invalid case at the boundary) |
| `DF-03` | The server boundary **NEVER** holds a business rule or an authorization decision. A domain `if` there belongs in the service. | critical | review |
| `DF-04` | The service is the only source of truth, and every state it returns **MUST** carry its version. | critical | test |
| `DF-05` | Every write **MUST** carry the version the person saw. A mismatch is refused as `conflict`, never overwritten. | critical | test (stale version refused) |
| `DF-06` | Every write **MUST** carry an idempotency key created once per intent, before the first attempt; every attempt of that intent carries the same key. | critical | test |
| `DF-07` | The service **MUST** apply a key once: the key and the write are stored in one transaction, and a repeat gets the stored answer. | critical | integration test (same key twice, one effect) |
| `DF-08` | Every call **MUST** end in one of three classes: value, declared refusal, failure. No other shape crosses the boundary. | critical | typecheck |
| `DF-09` | The refusals of a command are a closed list declared in its contract, and the screen **MUST** have one reaction for each. | high | typecheck (`match().exhaustive()`, `TSP-01`, or an exhaustive switch), review |
| `DF-10` | Every optimistic state **MUST** end replaced by the server's or rolled back; it is never left pending. | critical | test (each outcome) |
| `DF-11` | An answer whose version is older than the one shown **MUST** be discarded. | high | unit test |
| `DF-12` | Only `unavailable` is retried, at one layer, with the same key. A refusal is never retried. | high | review, test |
| `DF-13` | An answer that crosses the boundary **NEVER** carries a stack, a query, a path, an internal version or a secret. | critical | test |
| `DF-14` | A read **NEVER** writes. A write returns the canonical state it produced. | high | review |
| `DF-15` | Every feature **MUST** declare its actions in its spec (§ 11). | medium | review |

**Owned elsewhere, applied here.** `BFF-01` (rules and authorization in the backend), `BFF-04` (no write across two services orchestrated by the BFF), `BFF-05` (three validations, three purposes), `BFF-07` (payload types derive from the contract), `SCH-03` to `SCH-06` (schemas).

---

## 10. Antipatterns

| Antipattern | Breaks | Instead |
|---|---|---|
| The screen trusts its own validation and the boundary skips the parse | `DF-02` | parse again at the boundary with the same schema |
| A `PATCH` that overwrites whatever is there ("last write wins") | `DF-05` | send `expectedVersion`; refuse a mismatch |
| The key created inside the call that may be retried, so each retry gets a new one | `DF-06` | create the key with the intent, before the first attempt |
| A retry at the client, the boundary and the HTTP client at once | `DF-12` | one retrying layer, named in the project's reliability doc |
| An optimistic state that stays when the request fails silently | `DF-10` | roll back on every non-value outcome |
| A business "no" sent as a 500, or a 500 shown as "not allowed" | `DF-08`, `DF-09` | a declared refusal for the "no"; a failure for the 500 |
| An `if (user.role === 'admin')` in the boundary | `DF-03` | the service authorizes against the object |
| A slow first answer overwrites a fast second one | `DF-11` | compare versions before replacing |
| The error message of the database reaches the screen | `DF-13` | map to a refusal or a generic failure at the boundary |

---

## 11. Per-feature declaration

Each feature lists its actions in its spec, written from the specs folder's `_template.md`. The proof of each criterion follows the project's `docs/TESTING.md`.

```markdown
## Actions

| Action | Route | Input | Optimistic change | Service command | Refusals handled | Reconcile |
|---|---|---|---|---|---|---|
| renameProject | /projects/:id | { id, name, expectedVersion } | name updated in list and header | RenameProject | forbidden, not_found, conflict | replace with server name + version |
```

---

## 12. Skill contract

### Order of decisions for a new action

1. **Read or write?** A read needs no key and no version check (`DF-14`).
2. **Which command?** One input schema in the contract (`DF-02`).
3. **Which refusals?** The four common ones that apply, plus the command's own (`DF-09`).
4. **Optimistic or not?** If yes: what is predicted, and where it is shown (`DF-10`).
5. **What refreshes after?** The dependent views of the value.
6. **Write it in the spec's Actions table** (`DF-15`).

### How to cite a finding

```
`DF-05` — apps/api/src/features/projects/projects.use-cases.ts:42
renameProject writes without comparing expectedVersion with the stored version.
Fix: refuse with `conflict` when they differ, before the update.
See Data Flow § 3, "Version".
```

### How to cite a decision in a plan

A plan that adopts a rule cites its ID and the foundation of § 13: "Writes carry `expectedVersion` (`DF-05`; optimistic concurrency control, Kung and Robinson 1981)."

---

## 13. Foundations

Each decision of this note, the theory that justifies it, and what is taken from it.

| Decision | Rules | Foundation | Taken from it |
|---|---|---|---|
| Layers that call only the next one | `DF-01` | Dijkstra, *The Structure of the "THE"-Multiprogramming System*, 1968; Parnas, *On the Criteria To Be Used in Decomposing Systems into Modules*, 1972 | each level relies only on the one below; a module hides a decision that is likely to change |
| The trust boundary re-validates; client checks are feedback | `DF-02` | Saltzer, Reed and Clark, *End-to-End Arguments in System Design*, 1984; OWASP ASVS, input validation | a function can be completely and correctly implemented only at the end point; checks in the middle are a performance aid, never the guarantee |
| One schema, parsed at the edge | `DF-02`, `SCH-03` | King, *Parse, Don't Validate*, 2019 | parsing turns untrusted data into a type that cannot represent the invalid case |
| Rules and authorization in the service, not the boundary | `DF-03` | Stafford, *Service Layer*, in Fowler, PoEAA, 2002; Cockburn, *The Hexagonal (Ports & Adapters) Architecture*, 2005 | the application's boundary coordinates; the domain decides; adapters translate at the edge |
| Three classes of outcome, a closed list of refusals | `DF-08`, `DF-09` | Wlaschin, *Railway Oriented Programming*, 2014; RFC 9457, *Problem Details for HTTP APIs* | an expected failure is a value on its own track; an error body has a type and never leaks internals |
| Statuses, conflict, preconditions | `DF-05`, `DF-08` | RFC 9110, *HTTP Semantics*: 409, 412, 422, `If-Match` | the protocol already names a conflict with the current state and a failed precondition |
| The idempotency key | `DF-06`, `DF-07` | Helland, *Life beyond Distributed Transactions*, 2007; Helland, *Idempotence Is Not a Medical Condition*, 2012; IETF, *The Idempotency-Key HTTP Header Field* (draft) | a message can arrive more than once; the receiver remembers what it applied and answers a repeat the same way |
| The version and the stale write | `DF-04`, `DF-05` | Kung and Robinson, *On Optimistic Methods for Concurrency Control*, 1981; Rice, *Optimistic Offline Lock*, in Fowler, PoEAA, 2002 | proceed without a lock; validate at commit that nothing changed underneath; reject the late writer |
| Discard an answer older than the one shown | `DF-11` | Lamport, *Time, Clocks, and the Ordering of Events in a Distributed System*, 1978 | arrival order is not event order; a logical counter orders events |
| Optimistic state, then confirmed or rolled back | `DF-10` | Terry et al., *Managing Update Conflicts in Bayou*, 1995 | a tentative write is shown at once and later committed or undone by the authority |
| Reads and writes as separate flows | `DF-14` | Meyer, Command-Query Separation (*Object-Oriented Software Construction*, 1988); Young, CQRS, via Fowler, 2011 | asking a question never changes the answer; the two paths can be shaped separately |
| The form as a state machine | § 7 | Harel, *Statecharts: A Visual Formalism for Complex Systems*, 1987 | every state is named and every transition has an event; no state without an exit |
| No write across two services in the boundary | `BFF-04` | Garcia-Molina and Salem, *Sagas*, 1987 | a long transaction across services needs compensations, owned by the domain, not by an adapter |
| A boundary per client | [bff.md](data-flow-bff.md) | Newman, *Pattern: Backends For Frontends*, 2015 | each client gets a server shaped for its journey, owned with it |

---

## 14. Lineage

**Where this note departs from its sources.**

- **The version is a counter, not a timestamp or an ETag.** RFC 9110 offers `ETag` and `If-Match`; this note sends `expectedVersion` in the body, because the same value orders answers on the screen (`DF-11`) and a body field survives every client and transport. A project may add `ETag` on top.
- **A new intent gets a new key.** Some APIs keep the key per form, so a second submit is a repeat. Here the second submit is a new intent, and the version refuses it if the first was applied (`DF-05`). The key protects the network; the version protects the person.
- **A key still running is `unavailable`, not `conflict`.** Some APIs answer 409 for a key still being processed. Here the outcome is `unavailable`, so the client retries with the same key; `conflict` is kept for a stale version, which needs a refetch instead.
- **Authorization is the service's, not the boundary's.** Hexagonal adapters often hold "may this user call this?". Here the boundary only authenticates; the service authorizes against the object, so a direct call to the API cannot skip it (`BFF-01`).
- **`invalid` is a failure, not a refusal.** The client parsed with the same schema; when the boundary still refuses, the client and the contract drifted. It is logged and shown as a generic error, never as field errors from the server.

---

## 15. Versions

The version is in the frontmatter of this note and follows semantic versioning:

| Change | Version |
|---|---|
| a new rule, a new refusal, a stricter rule | minor; the history below says what a project must change |
| a rule removed or its meaning changed | major; a rule's meaning never changes under the same ID, so a new meaning gets a new ID |
| wording, examples, sources | patch |

A project names the version it follows in its `ARCHITECTURE.md` and updates it when it applies an entry of the history below. Findings and plans cite IDs, which stay valid across versions.

### History

Each entry says what changed and what a project must change to follow it.

#### 1.1.1 — 2026-12-20

The verification of `DF-09` names `match().exhaustive()` of the ts-pattern guide (`TSP-01`) beside the exhaustive switch. No rule changed meaning.

##### What a project must change

Nothing. A project that uses ts-pattern updates the line in `ARCHITECTURE.md` to "Data flow: tc96 Data Flow 1.1.1".

#### 1.1.0 — 2026-12-18

The schema rules move to [Schema First](schema-first.md), a discipline of its own.

| Before | Now |
|---|---|
| `DF-MONO-01`: the contract's entry imports only Zod | `SCH-05`, same meaning; the row in [monorepo.md](data-flow-monorepo.md) § 8 points to it |
| the contract "inferred downstream" cited `BFF-07` alone | `SCH-02`, `SCH-03` in [monorepo.md](data-flow-monorepo.md) § 2 and this note § 3 |

##### What a project must change

1. Update the line in `ARCHITECTURE.md` to "Data flow: tc96 Data Flow 1.1.0" and add "Schemas: tc96 Schema First 1.0.0".
2. Nothing in code: `DF-MONO-01` keeps its meaning under `SCH-05`.

#### 1.0.0 — 2026-12-18

First version as a discipline of the plugin. It replaces the copies that lived in the project templates: `docs/design-docs/data-flow.md` and `docs/design-docs/data-flow-bff.md`.

##### Changed from the template copies

| Before | Now | Why |
|---|---|---|
| `Result<T> = { ok: true … } \| { ok: false … }` as the one shape | three classes of outcome (value, refusal, failure); the tool notes fix the encoding (`DF-08`) | the BFF already returned values and refusals and threw failures; the two docs disagreed |
| six error codes: `validation`, `unauthorized`, `forbidden`, `not_found`, `conflict`, `unavailable` | four common refusals (`unauthenticated`, `forbidden`, `not_found`, `conflict`) plus the command's own, and three failures (`invalid`, `unavailable`, `unexpected`) | business refusals had no place; `validation` after a shared-schema parse is drift, not a mistake of the person |
| `conflict` carried `currentVersion` | `conflict` carries nothing; the screen refetches | the refetch gives the current state and version |
| key created by the application action | key created once per intent, before the first attempt; in the BFF, at the submit, in the mutation's variables (`DF-06`, `DF-BFF-08`) | the BFF created it in the component; the rule is about its lifetime, not its file |
| `unavailable` → retry with the same key, at any layer | only `unavailable`, at one layer, with the same key; the BFF does not retry mutations (`DF-12`) | the reliability doc already forbade retrying writes in the client |
| discard an older version: rule without code | `onSuccess` keeps a newer cached version (`DF-BFF-07`) | the BFF example overwrote the cache without comparing |
| `isRefusal`, `forbiddenFrom`, `isForbidden` used, not defined | defined once in `features/core/refusals.ts` ([bff.md](data-flow-bff.md) § 3) | the example did not compile |
| `.server.ts` typed from `.functions.ts` | `.server.ts` takes its types from the contract (`DF-BFF-05`) | it closed an import cycle |
| no version check in the store | compare-and-set in one statement (`DF-MONO-04`) | a read followed by a write lets two writers pass |
| no status map for refusals | one status and one `reason` per outcome ([monorepo.md](data-flow-monorepo.md) § 5) | the BFF told a version conflict from a key still running by an undocumented body |
| no theory | § 13 Foundations and § 14 Lineage, with references | planning cites the rule and its foundation |

##### What a project must change

1. Delete `docs/design-docs/data-flow.md` and `docs/design-docs/data-flow-bff.md`; add the line "Data flow: tc96 Data Flow 1.0.0" to `ARCHITECTURE.md`.
2. Rename the outcomes in code: `validation` → `invalid` (thrown), `unauthorized` → `unauthenticated`.
3. Add `features/core/refusals.ts` and `features/core/version.ts` as in [bff.md](data-flow-bff.md) § 3.
4. In each optimistic mutation, keep a newer cached version in `onSuccess`.
5. In the API, give each 409 and 422 a `reason` from [monorepo.md](data-flow-monorepo.md) § 5, and make each version check a single compare-and-set statement.
6. In `RELIABILITY.md`, replace the table of answers per idempotency key with a link to this note § 3 and [monorepo.md](data-flow-monorepo.md) § 5: a write with no key is `invalid` (422), not 400. Data Flow wins over the project's docs on behavior and statuses (this note § 8).

---

## References

- Cockburn, A. (2005). *The Hexagonal (Ports & Adapters) Architecture*. https://alistair.cockburn.us/hexagonal-architecture/
- Dijkstra, E. W. (1968). The Structure of the "THE"-Multiprogramming System. *Communications of the ACM*, 11(5). https://doi.org/10.1145/363095.363143
- Fowler, M. (2002). *Patterns of Enterprise Application Architecture*. Addison-Wesley. Service Layer (Randy Stafford): https://martinfowler.com/eaaCatalog/serviceLayer.html · Optimistic Offline Lock (David Rice): https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html
- Fowler, M. (2011). *CQRS*. https://martinfowler.com/bliki/CQRS.html
- Fowler, M. (2005). *CommandQuerySeparation*. https://martinfowler.com/bliki/CommandQuerySeparation.html
- Garcia-Molina, H., & Salem, K. (1987). Sagas. *SIGMOD '87*. https://doi.org/10.1145/38713.38742
- Harel, D. (1987). Statecharts: A Visual Formalism for Complex Systems. *Science of Computer Programming*, 8, 231–274. https://doi.org/10.1016/0167-6423(87)90035-9
- Helland, P. (2007). Life beyond Distributed Transactions: an Apostate's Opinion. *CIDR 2007*. https://www.ics.uci.edu/~cs223/papers/cidr07p15.pdf
- Helland, P. (2012). Idempotence Is Not a Medical Condition. *ACM Queue*, 10(4). https://queue.acm.org/detail.cfm?id=2187821
- IETF HTTPAPI WG. *The Idempotency-Key HTTP Header Field* (Internet-Draft, rev. 09). https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
- King, A. (2019). *Parse, Don't Validate*. https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/
- Kung, H. T., & Robinson, J. T. (1981). On Optimistic Methods for Concurrency Control. *ACM TODS*, 6(2). https://doi.org/10.1145/319566.319567
- Lamport, L. (1978). Time, Clocks, and the Ordering of Events in a Distributed System. *Communications of the ACM*, 21(7). https://doi.org/10.1145/359545.359563
- Meyer, B. (1988). *Object-Oriented Software Construction*. Prentice Hall.
- Newman, S. (2015). *Pattern: Backends For Frontends*. https://samnewman.io/patterns/architectural/bff/
- OWASP. *Application Security Verification Standard* 5.0.0 (2025). https://asvs.owasp.org/
- Parnas, D. L. (1972). On the Criteria To Be Used in Decomposing Systems into Modules. *Communications of the ACM*, 15(12). https://doi.org/10.1145/361598.361623
- RFC 9110 (2022). *HTTP Semantics*. https://www.rfc-editor.org/rfc/rfc9110
- RFC 9457 (2023). *Problem Details for HTTP APIs*. https://www.rfc-editor.org/rfc/rfc9457
- Saltzer, J. H., Reed, D. P., & Clark, D. D. (1984). End-to-End Arguments in System Design. *ACM TOCS*, 2(4). https://doi.org/10.1145/357401.357402
- Terry, D. B., et al. (1995). Managing Update Conflicts in Bayou, a Weakly Connected Replicated Storage System. *SOSP '95*, 172–183. https://doi.org/10.1145/224056.224070
- Wlaschin, S. (2014). *Railway Oriented Programming*. https://fsharpforfunandprofit.com/rop/
- Fronteira do BFF
- tanstack-start/layers.md
