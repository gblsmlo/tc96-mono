// Preload 2 (`bunfig.toml [test] preload`, after `@tc96/test-kit/happy-dom`): Testing Library inspects the browser
// globals when it is evaluated, so it loads only once happy-dom is registered (BUN-TEST-25). The document is shared by
// the tests of a file: every test unmounts what it rendered and leaves an empty body (BUN-TEST-26).
import { afterEach } from 'bun:test'
import { cleanup, configure } from '@testing-library/react'

// Every `render` and `renderHook` wraps its tree in <StrictMode> (ADR-0009): React renders each component twice and
// runs each effect setup, cleanup and setup again, so an impure render or an effect without a matching cleanup runs
// twice and fails a test that asserts on its external effect, while there is no `bun lint` to check the rules of hooks.
// A single call opts out with `reactStrictMode: false`.
configure({ reactStrictMode: true })

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})
