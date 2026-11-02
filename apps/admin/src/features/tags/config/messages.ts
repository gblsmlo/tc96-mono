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
