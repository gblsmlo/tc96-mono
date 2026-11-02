import { coreMessages, type ProblemMessages } from '../../core'

/**
 * pt-BR for a views call the api refused. A 409 is a name this member already uses in this collection (`duplicate` on
 * a save, a bare 409 on a rename); a 404 is a view that is gone; the api's English `title` never shows (ADR-0005 §6).
 */
export const savedViewMessages = {
  ...coreMessages,
  status: {
    ...coreMessages.status,
    404: 'Essa visão não existe mais.',
    409: 'Você já tem uma visão com esse nome.',
    422: 'Não foi possível salvar essa visão. Confira o nome e os filtros.',
  },
  codes: { duplicate: 'Você já tem uma visão com esse nome.' },
} as const satisfies ProblemMessages

export const VIEWS_LABEL = 'Visões salvas'
export const VIEWS_PLACEHOLDER = 'Nenhuma visão escolhida'
export const VIEWS_LOAD_ERROR_MESSAGE = 'Não foi possível carregar as visões.'
export const VIEWS_RETRY_LABEL = 'Tentar de novo'
export const VIEWS_SAVE_LABEL = 'Salvar visão'
export const VIEWS_RENAME_LABEL = 'Renomear visão'
export const VIEWS_DELETE_LABEL = 'Excluir visão'
export const VIEWS_NAME_LABEL = 'Nome da visão'
export const VIEWS_NAME_MESSAGE = 'Informe um nome de até 60 caracteres.'
export const VIEWS_CONFIRM_SAVE_LABEL = 'Salvar'
export const VIEWS_CONFIRM_RENAME_LABEL = 'Renomear'
export const VIEWS_CANCEL_LABEL = 'Cancelar'
export const VIEWS_CONFIRM_DELETE_LABEL = 'Excluir'

export const deleteViewQuestion = (name: string) => `Excluir a visão "${name}"?`
