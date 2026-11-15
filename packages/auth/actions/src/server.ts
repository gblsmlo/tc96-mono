/**
 * `@tc96/auth-actions/server`: the server handlers of an app that proxies `/api/auth/*` to the api (the SSR server
 * of a web or admin app, never the browser): the proxy, the session read, the login URL and the rule of a safe
 * `?redirect=`. Built with `--target node` (CORE-04, decision 5); `loginUrl` and `safeRedirect` are also in the browser
 * entry `.`, as a copy in each bundle with one source.
 */
// `export *`, not a named re-export: with `sideEffects: false`, Bun drops the modules behind a named re-export
// (`export { x } from './file'`) and emits an invalid bundle. test/entries.test.ts bundles the entry and fails if so.
export * from './fetch-session-user'
export * from './login-url'
export * from './proxy-auth-request'
export * from './safe-redirect'
