import type { AuthFormsUi } from '@tc96/core-auth-forms'
import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Form } from '@tc96/ui/form'
import { Input } from '@tc96/ui/input'
import { toastManager } from '@tc96/ui/toast'
import { PasswordField } from '../../../components/password-field'

/** The `@tc96/ui` components the core's auth forms render, injected through `AuthFormsProvider`. */
export const authFormsUi: AuthFormsUi = {
  Form,
  Field,
  FieldLabel,
  FieldError,
  Input,
  Button,
  PasswordInput: PasswordField,
  notify: (toast) => toastManager.add(toast),
}
