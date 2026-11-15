import { describe, expect, test } from 'bun:test'
import { defaultAuthFormLabels } from '../src/auth-form-labels'
import { mergeAuthFormLabels } from '../src/merge-auth-form-labels'

describe('defaultAuthFormLabels', () => {
  test('are the twelve pt-BR texts of the specs (AUTH-04 added newPassword and the two reset buttons)', () => {
    expect(defaultAuthFormLabels).toStrictEqual({
      email: 'Email',
      emailPlaceholder: 'voce@empresa.com',
      password: 'Senha',
      passwordPlaceholder: 'Sua senha',
      newPassword: 'Nova senha',
      newPasswordPlaceholder: 'Crie uma senha',
      name: 'Nome',
      namePlaceholder: 'Seu nome',
      signIn: 'Entrar',
      signUp: 'Criar conta',
      requestPasswordReset: 'Enviar link',
      resetPassword: 'Redefinir senha',
    })
  })

  test('are frozen: a consumer cannot change the defaults of every form', () => {
    expect(Object.isFrozen(defaultAuthFormLabels)).toBe(true)
  })
})

describe('mergeAuthFormLabels', () => {
  test('without labels, the defaults', () => {
    expect(mergeAuthFormLabels()).toStrictEqual({ ...defaultAuthFormLabels })
    expect(mergeAuthFormLabels({})).toStrictEqual({ ...defaultAuthFormLabels })
  })

  test('one key overrides that label and keeps every other default', () => {
    expect(mergeAuthFormLabels({ signIn: 'Acessar' })).toStrictEqual({ ...defaultAuthFormLabels, signIn: 'Acessar' })
  })

  test('a key given as undefined keeps its default: a partial never erases one', () => {
    expect(mergeAuthFormLabels({ email: undefined, password: 'Palavra-passe' })).toStrictEqual({
      ...defaultAuthFormLabels,
      password: 'Palavra-passe',
    })
  })

  test('an unknown key does not reach the labels', () => {
    const labels = { signUp: 'Cadastrar', extra: 'x' } as Parameters<typeof mergeAuthFormLabels>[0]
    expect(mergeAuthFormLabels(labels)).toStrictEqual({ ...defaultAuthFormLabels, signUp: 'Cadastrar' })
  })

  test('returns a new object and leaves the defaults untouched', () => {
    const merged = mergeAuthFormLabels({ name: 'Nome completo' })
    expect(merged).not.toBe(defaultAuthFormLabels)
    expect(defaultAuthFormLabels.name).toBe('Nome')
  })
})
