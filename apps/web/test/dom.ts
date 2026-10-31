import { GlobalRegistrator } from '@happy-dom/global-registrator'

// Browser globals (window, document, ...) for the web's component tests (ADR-0008: the DOM is scoped to the apps).
// React DOM and Testing Library read them when they load, and Bun starts the static imports of a test file
// before this file's body runs, so everything that needs the DOM is loaded here, after the register call, and
// the tests take it from this module. The web has no bunfig.toml preload: only the tests that render pay for a DOM.
if (!('document' in globalThis)) GlobalRegistrator.register({ url: 'http://localhost:5000/' })

export const { cleanup, fireEvent, render, waitFor } = await import('@testing-library/react')
export type { RenderResult } from '@testing-library/react'
export const { LoginForm } = await import('../src/features/auth/components/login-form')
export const { SignupForm } = await import('../src/features/auth/components/signup-form')
