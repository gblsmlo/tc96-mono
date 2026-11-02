import type { ActivityAction } from '@tc96/activity/contract/query'
import type { ActivityTarget } from '../lib/target'

/** The trail's time zone: one fixed zone, so the server render and the browser agree on every instant. */
export const ACTIVITY_TIME_ZONE = 'America/Sao_Paulo'

export const ACTIVITY_TITLE = 'Atividade'
export const ACTIVITY_EMPTY_MESSAGE = 'Nenhuma atividade registrada ainda.'
export const ACTIVITY_LOAD_ERROR_MESSAGE = 'Não foi possível carregar a atividade.'
export const ACTIVITY_LOADING_MESSAGE = 'Carregando atividade...'
export const ACTIVITY_RETRY_LABEL = 'Tentar de novo'
export const ACTIVITY_MORE_LABEL = 'Ver mais'
export const ACTIVITY_SYSTEM_ACTOR = 'Sistema'
export const ACTIVITY_EMPTY_VALUE = 'vazio'

/** How many events show before "Ver mais" (free to decide, L4h). */
export const ACTIVITY_PAGE_SIZE = 10

/** What an event says it did; a document's events add the document's name after a colon (AC-61). */
export const actionLabels = {
  created: 'Criado',
  updated: 'Alterado',
  completed: 'Concluído',
  cancelled: 'Cancelado',
  deleted: 'Excluído',
  document_attached: 'Documento anexado',
  document_removed: 'Documento removido',
} as const satisfies Record<ActivityAction, string>

/** pt-BR for the fields a trail names, per subject type; a field with no entry shows under its own name. */
export const fieldLabels = {
  task: {
    title: 'Título',
    body: 'Descrição',
    status: 'Status',
    priority: 'Prioridade',
    taskType: 'Tipo',
    assigneeUserId: 'Responsável',
    startAt: 'Início',
    endAt: 'Fim',
    isAllDay: 'Dia inteiro',
    recurrenceFrequency: 'Recorrência',
    recurrenceInterval: 'Intervalo da recorrência',
    recurrenceUntil: 'Fim da recorrência',
    reminderOffsetsMinutes: 'Lembretes (minutos antes)',
    dueAt: 'Prazo',
    visibility: 'Visibilidade',
    archivedAt: 'Arquivada em',
  },
  agenda_entry: {
    title: 'Título',
    startsAt: 'Início',
    endsAt: 'Fim',
    isAllDay: 'Dia inteiro',
    description: 'Descrição',
    location: 'Local',
  },
  note: {
    title: 'Título',
    body: 'Conteúdo',
  },
} as const satisfies Partial<Record<ActivityTarget['type'], Record<string, string>>>

/** pt-BR for the closed values a field can hold, by the value the api stores. */
export const valueLabels: Readonly<Record<string, string>> = {
  pending: 'Pendente',
  in_progress: 'Em andamento',
  completed: 'Concluída',
  canceled: 'Cancelada',
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
  urgent: 'Urgente',
  call: 'Ligação',
  email: 'E-mail',
  meeting: 'Reunião',
  follow_up: 'Acompanhamento',
  internal_activity: 'Atividade interna',
  other: 'Outro',
  workspace: 'Todo o workspace',
  restricted: 'Restrita (criador e responsável)',
  daily: 'Todos os dias',
  weekdays: 'Dias úteis',
  weekly: 'Toda semana',
  monthly: 'Todo mês',
  yearly: 'Todo ano',
}

/** A rich-text field's value is a document, not a line: the trail says it changed and shows neither side. */
export const RICH_FIELDS: ReadonlySet<string> = new Set(['body'])
export const RICH_CHANGED_LABEL = 'alterado'
