import { coreMessages, type ProblemMessages } from '../../core'

/** pt-BR for the notes' writes: a 403 is `forbidden` (only the author changes a note, AC-60), a 422 names its field. */
export const noteMessages = {
  ...coreMessages,
  codes: { forbidden: 'Só quem escreveu a nota pode alterá-la.' },
  fields: { title: 'Informe o título, com até 200 caracteres.', body: 'O conteúdo da nota não é válido.' },
} as const satisfies ProblemMessages

const DELETE_FAILED = 'Não foi possível excluir a nota, tente de novo.'

/** pt-BR for a deletion the api refused: only the author deletes (403), a 404 means it is already gone. */
export const deleteNoteMessages = {
  ...coreMessages,
  status: {
    ...coreMessages.status,
    404: 'A nota não existe mais.',
    500: DELETE_FAILED,
    502: DELETE_FAILED,
    503: DELETE_FAILED,
  },
} as const satisfies ProblemMessages

/** The default size of a page of the notes list. */
export const NOTES_PAGE_SIZE = 20

/** A note with one empty paragraph: what the editor starts from. */
export const EMPTY_NOTE_BODY = [{ type: 'p', children: [{ text: '' }] }]
