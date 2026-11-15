import { describe, expect, test } from 'bun:test'
import { render, screen } from '@testing-library/react'

// No linter checks the rules of hooks yet (ADR-0009): the preload @tc96/test-kit/testing-library wraps every render
// in <StrictMode>, which calls each component twice per render, so a form that writes outside itself while it renders
// fails a test that asserts on that write. This file fails when that wrapper is gone from the preload or bunfig.toml.
function countRenders(counter: { calls: number }) {
  return function Counted() {
    counter.calls += 1
    return <p>rendered</p>
  }
}

describe('StrictMode in the form tests of @tc96/auth-forms', () => {
  test('render mounts under StrictMode: a component body runs twice for one render', () => {
    const counter = { calls: 0 }
    const Counted = countRenders(counter)
    render(<Counted />)

    expect(screen.getByText('rendered')).toBeTruthy()
    expect(counter.calls).toBe(2)
  })

  test('the second call comes from StrictMode: with reactStrictMode false the body runs once', () => {
    const counter = { calls: 0 }
    const Counted = countRenders(counter)
    render(<Counted />, { reactStrictMode: false })

    expect(counter.calls).toBe(1)
  })
})
