import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { AuthFeedbackToast } from '@tc96/core-auth-actions'
import type { AuthFormsUi } from '@tc96/core-auth-forms'
import { toastManager } from '@tc96/ui/toast'
import { authFormsUi } from '../src/features/auth/lib/auth-forms-ui'

// Every member of the contract, the optional ones included: a member added to `AuthFormsUi` fails the type check
// here until this list (and `authFormsUi`) names it.
const members = {
  Form: true,
  Field: true,
  FieldLabel: true,
  FieldError: true,
  Input: true,
  Button: true,
  PasswordInput: true,
  notify: true,
} satisfies Record<keyof AuthFormsUi, true>

describe('authFormsUi', () => {
  afterEach(() => {
    mock.restore()
  })

  test('injects every member of AuthFormsUi, the password field and the toast included', () => {
    for (const member of Object.keys(members) as (keyof AuthFormsUi)[]) {
      expect(typeof authFormsUi[member]).toBe('function')
    }
  })

  test('notify hands the toast to the @tc96/ui toast manager as is', () => {
    const add = spyOn(toastManager, 'add').mockReturnValue('toast-id')
    const toast: AuthFeedbackToast = {
      description: 'E-mail ou senha incorretos.',
      title: 'Falha ao entrar',
      type: 'error',
    }

    authFormsUi.notify?.(toast)

    expect(add).toHaveBeenCalledTimes(1)
    expect(add).toHaveBeenCalledWith(toast)
  })
})
