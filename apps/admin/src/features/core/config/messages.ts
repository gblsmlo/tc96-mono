import type { ProblemMessages } from '../api/messages'

/**
 * The admin's pt-BR copy for a problem, by status. A feature adds its own `codes` and `fields` over these
 * (`{ ...coreMessages, codes: { 'slug-taken': '...' } }`). The api's English `title` never appears.
 */
export const coreMessages = {
  fallback: 'Algo deu errado. Tente novamente.',
  status: {
    400: 'Não foi possível entender o pedido.',
    401: 'Sua sessão expirou. Entre novamente.',
    403: 'Você não tem permissão para fazer isso.',
    404: 'Não encontramos o que você procura.',
    409: 'Essa alteração entra em conflito com o que já existe.',
    422: 'Confira os dados informados.',
    500: 'Não foi possível concluir agora. Tente novamente.',
    502: 'Não foi possível concluir agora. Tente novamente.',
    503: 'O serviço está indisponível no momento. Tente novamente em instantes.',
  },
} as const satisfies ProblemMessages
