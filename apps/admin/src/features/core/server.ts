/**
 * The server-only entry of the core feature: the api client, which carries the visitor's cookie and the api's address,
 * and the server env, which holds `API_URL`, `WEB_URL` and `AUTH_PROXY_SECRET`. Only a server function or a server route
 * imports it (ADR-0005 §5); the `core` barrel the browser graph reaches exports neither, and `test/server-only.test.ts`
 * fails when a module outside the server side imports this file.
 */
export { type ApiClient, createApiClient } from './api/api-client'
export { serverEnv } from './api/env'
