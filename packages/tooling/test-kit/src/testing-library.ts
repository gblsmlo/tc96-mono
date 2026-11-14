// Preload 2 (`bunfig.toml [test] preload`, after `@tc96/test-kit/happy-dom`): Testing Library inspects the browser
// globals when it is evaluated, so it loads only once happy-dom is registered (BUN-TEST-25). The document is shared by
// the tests of a file: every test unmounts what it rendered and leaves an empty body (BUN-TEST-26).
import { afterEach } from 'bun:test'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})
