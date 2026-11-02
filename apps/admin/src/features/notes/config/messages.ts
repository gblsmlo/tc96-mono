import { coreMessages, type ProblemMessages } from '../../core'

/** pt-BR for the notes' writes: a 403 is `forbidden` (only the author changes a note, AC-60), a 422 names its field. */
export const noteMessages = {
  ...coreMessages,
  codes: { forbidden: 'Só quem escreveu a nota pode alterá-la.' },
  fields: { title: 'Informe o título, com até 200 caracteres.', body: 'O conteúdo da nota não é válido.' },
} as const satisfies ProblemMessages

/** The default size of a page of the notes list. */
export const NOTES_PAGE_SIZE = 20

/** A note with one empty paragraph: what the editor starts from. */
export const EMPTY_NOTE_BODY = [{ type: 'p', children: [{ text: '' }] }]
