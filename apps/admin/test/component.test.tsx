import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { useState } from 'react'

// Proves the harness (ADR-0008): the admin's `bun test` renders components and hooks in a DOM.
// It imports nothing from the app, so it holds as the app's screens change.

afterEach(cleanup)

function Counter() {
  const [count, setCount] = useState(0)
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      Cliques: {count}
    </button>
  )
}

describe('component harness', () => {
  test('renders a component and handles a click', () => {
    render(<Counter />)
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button').textContent).toBe('Cliques: 1')
  })

  test('runs a hook', () => {
    const { result } = renderHook(() => useState('a'))
    expect(result.current[0]).toBe('a')
  })
})
