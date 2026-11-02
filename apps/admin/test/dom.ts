import { GlobalRegistrator } from '@happy-dom/global-registrator'

// The server's fetch API, kept before the DOM replaces it: happy-dom's `Headers` drops `cookie` and `set-cookie`, as
// a browser's does. A server-side test swaps these in with `withServerFetchApi`; no test unregisters the DOM.
const serverFetchApi = { Headers, Request, Response }

// Browser globals (window, document, ...) for component tests. Testing Library reads them at import time,
// so this preload runs first, from apps/admin/bunfig.toml.
GlobalRegistrator.register()

const browserFetchApi = { Headers, Request, Response }

/** `use` puts the server's `Headers`, `Request` and `Response` on the global; `restore` puts the DOM's back. */
export function withServerFetchApi(): { use: () => void; restore: () => void } {
  return {
    use: () => void Object.assign(globalThis, serverFetchApi),
    restore: () => void Object.assign(globalThis, browserFetchApi),
  }
}
