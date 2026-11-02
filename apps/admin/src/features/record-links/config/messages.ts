import { coreMessages, type ProblemMessages } from '../../core'
import type { LinkableType } from '../lib/target'

/**
 * pt-BR for a links call the api refused. The code decides first (`duplicate`), then the status; the api's English
 * `title` never shows (ADR-0005 §6). A 422 is a record that cannot be an end of a link, or the record itself (AC-42).
 */
export const linkMessages = {
  ...coreMessages,
  status: {
    ...coreMessages.status,
    404: 'O registro ou o vínculo não existe mais, ou você não tem acesso a ele.',
    422: 'Não é possível vincular esse registro.',
  },
  codes: { duplicate: 'Esses registros já estão vinculados.' },
} as const satisfies ProblemMessages

export const LINKS_TITLE = 'Vínculos'
export const LINKS_EMPTY_MESSAGE = 'Nenhum vínculo ainda.'
export const LINKS_LOAD_ERROR_MESSAGE = 'Não foi possível carregar os vínculos.'
export const LINKS_LOADING_MESSAGE = 'Carregando vínculos...'
export const LINKS_RETRY_LABEL = 'Tentar de novo'

export const PICKER_OPEN_LABEL = 'Vincular registro'
export const PICKER_CLOSE_LABEL = 'Fechar'
export const PICKER_TYPE_LABEL = 'Tipo do registro'
export const PICKER_SEARCH_LABEL = 'Buscar registro'
export const PICKER_LOADING_MESSAGE = 'Buscando registros...'
export const PICKER_EMPTY_MESSAGE = 'Nenhum registro encontrado.'
export const PICKER_ERROR_MESSAGE = 'Não foi possível buscar os registros.'

/** The two kinds of record a link joins, as the picker and the list name them. */
export const linkTypeLabels = {
  task: 'Tarefa',
  agenda_entry: 'Compromisso',
} as const satisfies Record<LinkableType, string>

export const linkOptionLabel = (title: string) => `Vincular ${title}`
export const unlinkLabel = (title: string) => `Remover vínculo com ${title}`
