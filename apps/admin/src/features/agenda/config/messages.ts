import { coreMessages, type ProblemMessages } from '../../core'

/**
 * pt-BR for the agenda's writes. The api's 422 names the field in `errors[].path` (`endsAt` for an interval that ends
 * before it starts), and its 403 is `forbidden`: only the organizer changes or cancels an entry (AC-60).
 */
export const agendaMessages = {
  ...coreMessages,
  codes: {
    forbidden: 'Só quem organiza o compromisso pode alterá-lo.',
    'invalid-interval': 'O fim não pode ser antes do início.',
  },
  fields: {
    title: 'Informe o título, com até 200 caracteres.',
    startsAt: 'Informe a data e a hora do início.',
    endsAt: 'O fim precisa ser uma data e hora, e não pode ser antes do início.',
    description: 'A descrição pode ter até 5000 caracteres.',
    location: 'O local pode ter até 200 caracteres.',
  },
} as const satisfies ProblemMessages

export type AgendaField = keyof typeof agendaMessages.fields

export const agendaFields = Object.keys(agendaMessages.fields) as AgendaField[]

/** pt-BR for what the contract's rules reject in the browser: one line per field, the interval rule apart. */
export function validationMessage(field: AgendaField, code: string | undefined): string {
  if (field === 'endsAt' && code === 'custom') return agendaMessages.codes['invalid-interval']
  return agendaMessages.fields[field]
}
