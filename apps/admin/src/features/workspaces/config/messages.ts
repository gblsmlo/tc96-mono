import { coreMessages, type ProblemMessages } from '../../core'

/**
 * pt-BR for the onboarding form. The api's 409 (`slug-taken`) and 422 name the `slug` field in `errors[].path`, so
 * both read on the slug field; a user that already has a workspace is a form-level message.
 */
export const workspaceMessages = {
  ...coreMessages,
  codes: {
    'slug-taken': 'Esse endereço já está em uso. Escolha outro.',
    'already-has-workspace': 'Você já tem um workspace.',
  },
  fields: {
    slug: 'Esse endereço não pode ser usado. Escolha outro.',
  },
} as const satisfies ProblemMessages

type FormField = 'name' | 'slug'

/** pt-BR for what the contract's rules reject in the browser, by field and issue code. */
export function validationMessage(field: FormField, code: string | undefined): string {
  if (field === 'name') {
    if (code === 'too_big') return 'O nome pode ter no máximo 120 caracteres.'
    return 'O nome precisa ter ao menos 2 caracteres.'
  }
  switch (code) {
    case 'too_small':
      return 'O endereço precisa ter ao menos 2 caracteres.'
    case 'too_big':
      return 'O endereço pode ter no máximo 48 caracteres.'
    case 'custom':
      return 'Esse endereço é reservado. Escolha outro.'
    default:
      return 'Use letras minúsculas e números, separados por hífen.'
  }
}
