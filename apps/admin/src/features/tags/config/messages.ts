import type { TagResponse } from '@tc96/tags/contract'
import { coreMessages, type ProblemMessages } from '../../core'

/**
 * pt-BR for the catalog's writes. A duplicate is `duplicate` (409: the same normalized name, AC-40); a 403 is shown
 * as the permission surface, not as a line.
 */
export const tagMessages = {
  ...coreMessages,
  codes: { duplicate: 'Essa tag já existe' },
  fields: { name: 'Informe o nome da tag, com até 40 caracteres.' },
} as const satisfies ProblemMessages

/** pt-BR for the write that sets a record's tags: the api's 404 (the record vanished) and 422 (an unknown tag, too many). */
export const recordTagMessages = {
  ...coreMessages,
  status: {
    ...coreMessages.status,
    404: 'O registro não existe mais ou você não tem acesso a ele.',
    422: 'Não foi possível aplicar essas tags. Atualize a página e tente de novo.',
  },
} as const satisfies ProblemMessages

export const RECORD_TAGS_TITLE = 'Tags'
export const RECORD_TAGS_APPLIED_LABEL = 'Tags aplicadas'
export const RECORD_TAGS_EMPTY_MESSAGE = 'Nenhuma tag aplicada.'
export const RECORD_TAGS_CATALOG_EMPTY_MESSAGE = 'O workspace ainda não tem tags. Crie uma em Configurações.'
export const RECORD_TAGS_LOADING_MESSAGE = 'Carregando tags...'
export const RECORD_TAGS_LOAD_ERROR_MESSAGE = 'Não foi possível carregar as tags.'
export const RECORD_TAGS_RETRY_LABEL = 'Tentar de novo'
export const RECORD_TAGS_LIMIT_MESSAGE = 'Este registro já tem o máximo de 20 tags.'

/** The palette's names in pt-BR; a colour is never the only thing that tells a tag apart, the name is always shown. */
export const tagColorLabels = {
  gray: 'Cinza',
  red: 'Vermelho',
  orange: 'Laranja',
  yellow: 'Amarelo',
  green: 'Verde',
  teal: 'Verde-azulado',
  blue: 'Azul',
  purple: 'Roxo',
  pink: 'Rosa',
} as const satisfies Record<TagResponse['color'], string>

/** Each colour's swatch as a whole class name, so Tailwind finds it (TW-SRC-01). */
export const tagSwatchClasses = {
  gray: 'bg-gray-500',
  red: 'bg-red-500',
  orange: 'bg-orange-500',
  yellow: 'bg-yellow-500',
  green: 'bg-green-500',
  teal: 'bg-teal-500',
  blue: 'bg-blue-500',
  purple: 'bg-purple-500',
  pink: 'bg-pink-500',
} as const satisfies Record<TagResponse['color'], string>
