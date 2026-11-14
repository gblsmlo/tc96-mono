import { describe, expect, test } from 'bun:test'
import { render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { AuthFormsProvider, useAuthFormsUi } from '../src/auth-forms-provider'
import { fakeUi } from './fake-auth-forms-ui'

const MESSAGE = 'useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>'

describe('useAuthFormsUi', () => {
  test('outside AuthFormsProvider throws the message that names it', () => {
    expect(() => renderHook(() => useAuthFormsUi())).toThrow(MESSAGE)
  })

  test('inside AuthFormsProvider returns the injected ui', () => {
    const ui = fakeUi()
    const wrapper = ({ children }: { children: ReactNode }) => <AuthFormsProvider ui={ui}>{children}</AuthFormsProvider>
    const { result } = renderHook(() => useAuthFormsUi(), { wrapper })

    expect(result.current).toBe(ui)
  })

  test('the nearest provider wins', () => {
    const outer = fakeUi()
    const inner = fakeUi({ FieldLabel: ({ children }) => <span>inner {children}</span> })
    function Label() {
      const { FieldLabel } = useAuthFormsUi()
      return <FieldLabel>Email</FieldLabel>
    }
    render(
      <AuthFormsProvider ui={outer}>
        <AuthFormsProvider ui={inner}>
          <Label />
        </AuthFormsProvider>
      </AuthFormsProvider>,
    )

    expect(screen.getByText('inner Email').tagName).toBe('SPAN')
  })
})
