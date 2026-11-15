/** The texts of the forms of this package: a form takes a partial, merged over `defaultAuthFormLabels`. */
export type AuthFormLabels = {
  email: string
  emailPlaceholder: string
  password: string
  passwordPlaceholder: string
  newPassword: string
  newPasswordPlaceholder: string
  name: string
  namePlaceholder: string
  signIn: string
  signUp: string
  requestPasswordReset: string
  resetPassword: string
}

/** The pt-BR texts of the forms, the ones the tc96 web shows. */
export const defaultAuthFormLabels: Readonly<AuthFormLabels> = Object.freeze({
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
