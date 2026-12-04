import { defaultAuthCommonLabels } from '../shared/labels'
import type { ForgotPassword6Labels } from './types'

export const defaultForgotPassword6Labels: ForgotPassword6Labels = {
  backToLogin: 'Voltar para entrar',
  description: 'Informe seu e-mail e enviaremos um link para redefinir a senha.',
  email: defaultAuthCommonLabels.email,
  errorTitle: defaultAuthCommonLabels.errorTitle,
  mediaLabel: 'Apresentação do produto',
  sentDescription: (destination) =>
    destination
      ? `Se houver uma conta com ${destination}, enviamos um link para redefinir a senha.`
      : 'Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha.',
  sentTitle: 'Confira seu e-mail',
  submit: 'Enviar link',
  title: 'Esqueceu a senha?',
  useAnotherEmail: 'Usar outro e-mail',
}
