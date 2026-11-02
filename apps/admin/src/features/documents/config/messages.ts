import { coreMessages, type ProblemMessages } from '../../core'

/**
 * pt-BR for a documents call the api refused. The code decides first (`quota-exceeded`, `upload-missing`), then the
 * field a 422 names, then the status. The api's English `title` never shows (ADR-0005 §6).
 */
export const documentMessages = {
  ...coreMessages,
  status: {
    ...coreMessages.status,
    404: 'O registro não existe mais ou você não tem acesso a ele.',
    503: 'Arquivos indisponíveis no momento. Você ainda pode anexar links.',
  },
  codes: {
    'storage-unavailable': 'Arquivos indisponíveis no momento. Você ainda pode anexar links.',
    'quota-exceeded': 'O espaço de armazenamento do workspace acabou. Remova arquivos ou anexe um link.',
    'upload-missing': 'Envio não concluído. O arquivo não chegou ao armazenamento: envie de novo.',
    'storage-failed': 'Não foi possível enviar o arquivo. Tente de novo.',
    'already-available': 'Este arquivo já foi enviado.',
  },
} as const satisfies ProblemMessages

export const DOCUMENTS_EMPTY_MESSAGE = 'Nenhum documento ainda.'
export const DOCUMENTS_LOAD_ERROR_MESSAGE = 'Não foi possível carregar os documentos.'
export const DOCUMENT_OPEN_ERROR_MESSAGE = 'Não foi possível abrir o documento. Tente de novo.'

export const DOCUMENT_STATUS_LABELS = { pending: 'Envio pendente', available: 'Disponível' } as const

/** pt-BR for what the contract's link rules reject in the browser, by form field. */
export function linkValidationMessage(field: 'name' | 'url'): string {
  return field === 'name' ? 'Informe um nome para o link.' : 'Informe um endereço http ou https válido.'
}
