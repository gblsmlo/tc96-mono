import type {
  TaskPriority,
  TaskRecurrenceFrequency,
  TaskStatus,
  TaskType,
  TaskVisibility,
} from '@tc96/tasks/contract/query'
import {
  taskPriorities,
  taskRecurrenceFrequencies,
  taskStatuses,
  taskTypes,
  taskVisibilities,
} from '@tc96/tasks/contract/query'

// pt-BR labels for the contract's value lists. The lists come from the contract (ADR-0006), so a value added there
// without a label here fails the type check, and the order of each picker is the contract's.

const TASK_TYPE_LABELS = {
  call: 'Ligação',
  email: 'E-mail',
  meeting: 'Reunião',
  follow_up: 'Acompanhamento',
  internal_activity: 'Atividade interna',
  other: 'Outro',
} as const satisfies Record<TaskType, string>

const TASK_STATUS_LABELS = {
  pending: 'Pendente',
  in_progress: 'Em andamento',
  completed: 'Concluída',
  canceled: 'Cancelada',
} as const satisfies Record<TaskStatus, string>

const TASK_PRIORITY_LABELS = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
  urgent: 'Urgente',
} as const satisfies Record<TaskPriority, string>

const TASK_VISIBILITY_LABELS = {
  workspace: 'Todo o workspace',
  restricted: 'Restrita (criador e responsável)',
} as const satisfies Record<TaskVisibility, string>

const RECURRENCE_LABELS = {
  daily: 'Todos os dias',
  weekdays: 'Dias úteis',
  weekly: 'Toda semana',
  monthly: 'Todo mês',
  yearly: 'Todo ano',
} as const satisfies Record<TaskRecurrenceFrequency, string>

export type Option<T extends string> = { value: T; label: string }

const options = <T extends string>(values: readonly T[], labels: Record<T, string>): Option<T>[] =>
  values.map((value) => ({ value, label: labels[value] }))

export const TYPE_OPTIONS = options(taskTypes, TASK_TYPE_LABELS)
export const STATUS_OPTIONS = options(taskStatuses, TASK_STATUS_LABELS)
export const PRIORITY_OPTIONS = options(taskPriorities, TASK_PRIORITY_LABELS)
export const VISIBILITY_OPTIONS = options(taskVisibilities, TASK_VISIBILITY_LABELS)
export const RECURRENCE_OPTIONS = options(taskRecurrenceFrequencies, RECURRENCE_LABELS)

export const typeLabel = (value: TaskType) => TASK_TYPE_LABELS[value]
export const statusLabel = (value: TaskStatus) => TASK_STATUS_LABELS[value]
export const priorityLabel = (value: TaskPriority | null) => (value ? TASK_PRIORITY_LABELS[value] : 'Sem prioridade')
export const visibilityLabel = (value: TaskVisibility) => TASK_VISIBILITY_LABELS[value]
export const recurrenceLabel = (value: TaskRecurrenceFrequency) => RECURRENCE_LABELS[value]
