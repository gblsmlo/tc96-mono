import { coreMessages, type ProblemMessages } from '../../core'

/**
 * pt-BR for a task write the api refused. The code decides first (`unknown-assignee`, `creator-only`), then the field
 * a 422 names, then the status. The api's English `title` never shows.
 */
export const taskMessages = {
  ...coreMessages,
  codes: {
    'unknown-assignee': 'Esse membro não pode receber tarefas. O responsável anterior foi mantido.',
    'creator-only': 'Só quem criou a tarefa pode fazer isso.',
    forbidden: 'Você não tem permissão para alterar esta tarefa.',
    'invalid-schedule': 'As datas, a repetição e os lembretes não combinam com o que já está salvo na tarefa.',
    'checklist-full': 'A lista de verificação chegou ao limite de itens.',
  },
  fields: {
    assigneeUserId: 'Esse membro não pode receber tarefas. O responsável anterior foi mantido.',
  },
} as const satisfies ProblemMessages

export type TaskFormField =
  | 'title'
  | 'description'
  | 'taskType'
  | 'status'
  | 'priority'
  | 'assigneeUserId'
  | 'visibility'
  | 'isAllDay'
  | 'startAt'
  | 'endAt'
  | 'dueAt'
  | 'recurrenceFrequency'
  | 'recurrenceInterval'
  | 'recurrenceUntil'
  | 'reminders'

/** pt-BR for what the contract's rules reject in the browser, by form field and issue code. */
export function validationMessage(field: TaskFormField, code: string | undefined): string {
  switch (field) {
    case 'title':
      return code === 'too_big' ? 'O título pode ter no máximo 200 caracteres.' : 'Informe um título.'
    case 'endAt':
      return code === 'custom' ? 'O fim não pode ser antes do início.' : 'Informe uma data válida.'
    case 'recurrenceUntil':
      return code === 'custom' ? 'A repetição não pode terminar antes de começar.' : 'Informe uma data válida.'
    case 'recurrenceFrequency':
      return 'A repetição precisa de um início ou de um prazo.'
    case 'recurrenceInterval':
      return 'Informe um intervalo de 1 ou mais.'
    case 'reminders':
      return code === 'custom'
        ? 'Os lembretes precisam de um início ou de um prazo.'
        : 'Informe os minutos antes, separados por vírgula (por exemplo 15, 60).'
    case 'startAt':
    case 'dueAt':
      return 'Informe uma data válida.'
    default:
      return 'Confira este campo.'
  }
}
