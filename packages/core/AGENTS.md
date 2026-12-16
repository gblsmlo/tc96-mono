# packages/core
Domain packages (kind `domain`): the contract, ports, rules and use cases of one entity the api serves. No table, no SQL, no HTTP.

## Rules
- A domain imports only its own `contract` and isomorphic libraries (`zod`); never `infra`, not even as a type (B2), and never another family (B6). Two domains compose in the app, by injection.
- `src/contract.ts` is the only source of schemas and types: Zod written by hand, with the `z.infer` type beside it. No `types.ts`, no hand-written type.
- The response schema decides which columns leave. A new table column stays private until it is added there; `test/public-fields.test.ts` pins the list.
- A use case has the shape `(port, input)`. It passes fields by name (`name: patch.name`), never the incoming object.
- Several reads and writes in one use case go through `transaction(work)` on the port. No app opens a transaction.
- An expected failure is a value, not an exception: `undefined` for missing or foreign to the organization, a string for a business refusal.
- A domain does not know another family's vocabulary (roles are auth's): the use case receives the role as an argument.
- Tests run without a database, on an in-memory port that records the calls (`test/memory-gateway.ts` in `packages/core/users`). The SQL is proven by the store in `@tc96/database`.
- A barrel re-exports with `export * from './<file>'`, never `export { x } from './<file>'`.

## Commands
```sh
bun run --filter '@tc96/users' test
cd packages/core/users && bun test ./test/use-cases.test.ts
```
After a contract change, also run `bun run --filter '@tc96/database' test` (`test/contracts.test.ts`) and the api.

## Read before changing
- [docs/architecture/overview.md](../../docs/architecture/overview.md) section 5: the inside of a domain.
- [.oxlintrc.json](../../.oxlintrc.json): the import rules of this folder.
- [docs/guidelines/testing.md](../../docs/guidelines/testing.md) section 8: what to run for each change.
