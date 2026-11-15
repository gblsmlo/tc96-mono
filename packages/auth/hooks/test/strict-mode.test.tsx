import { describe, expect, test } from 'bun:test'
import { renderHook } from '@testing-library/react'
import { useEffect } from 'react'

// No linter checks the rules of hooks yet (ADR-0009): the preload @tc96/test-kit/testing-library wraps every
// renderHook in <StrictMode>, which runs each effect setup, cleanup and setup again on mount, so a hook whose effect
// has no matching cleanup fails a test that counts its external calls. This file fails when that wrapper is gone from
// the preload or bunfig.toml.
function useEffectLog(log: string[]) {
  useEffect(() => {
    log.push('setup')
    return () => {
      log.push('cleanup')
    }
  }, [log])
}

describe('StrictMode in the hook tests of @tc96/auth-hooks', () => {
  test('renderHook mounts under StrictMode: an effect runs setup, cleanup, setup', () => {
    const log: string[] = []
    renderHook(() => useEffectLog(log))

    expect(log).toEqual(['setup', 'cleanup', 'setup'])
  })

  test('the second run comes from StrictMode: with reactStrictMode false the effect runs once', () => {
    const log: string[] = []
    renderHook(() => useEffectLog(log), { reactStrictMode: false })

    expect(log).toEqual(['setup'])
  })
})
