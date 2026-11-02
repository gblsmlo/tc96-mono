import { GlobalRegistrator } from '@happy-dom/global-registrator'

// The server's fetch API, kept before the DOM replaces it: happy-dom's `Headers` drops `cookie` and `set-cookie`, as
// a browser's does. A server-side test swaps these in with `withServerFetchApi`; no test unregisters the DOM.
const serverFetchApi = { Headers, Request, Response }

// Browser globals (window, document, ...) for component tests. Testing Library reads them at import time,
// so this preload runs first, from apps/admin/bunfig.toml.
GlobalRegistrator.register()

// happy-dom has no `HTMLSelectElement.size` and no `HTMLOptionElement.defaultSelected`, which React Hook Form reads to
// tell whether a `<select>` was edited before it mounted. Without them every select looks edited, and RHF keeps the first
// option instead of the form's default. A browser has both, so they are defined here the way a browser answers.
Object.defineProperty(HTMLSelectElement.prototype, 'size', {
  configurable: true,
  get(this: HTMLSelectElement) {
    return Number(this.getAttribute('size')) || 0
  },
})
Object.defineProperty(HTMLOptionElement.prototype, 'defaultSelected', {
  configurable: true,
  get(this: HTMLOptionElement) {
    return this.hasAttribute('selected')
  },
})

const browserFetchApi = { Headers, Request, Response }

/** `use` puts the server's `Headers`, `Request` and `Response` on the global; `restore` puts the DOM's back. */
export function withServerFetchApi(): { use: () => void; restore: () => void } {
  return {
    use: () => void Object.assign(globalThis, serverFetchApi),
    restore: () => void Object.assign(globalThis, browserFetchApi),
  }
}
