import { defineRecordDialog } from '@tc96/ui/patterns/record-dialog/core'
import {
  emptyValueLabels,
  priorityLabels,
  propertyLabels,
  statusLabels,
  visibilityLabels,
} from '@tc96/ui/lib/vocabulary'

const statuses = ['todo', 'in-progress', 'done', 'canceled'] as const

const priorities = ['urgent', 'high', 'medium', 'low'] as const

const visibilities = ['workspace', 'restricted'] as const

export const taskRecordDialogSchema = defineRecordDialog({
  key: 'tasks',
  headline: {
    title: {
      label: 'Título da tarefa',
      placeholder: 'Sem título',
      required: true,
    },
    description: {
      label: 'Descrição da tarefa',
      placeholder: 'Adicionar descrição...',
    },
  },
  properties: [
    {
      icon: 'status',
      id: 'status',
      kind: 'select',
      label: propertyLabels.status,
      options: statuses.map((value) => ({
        appearance: { kind: 'status', value },
        label: statusLabels[value],
        value,
      })),
    },
    {
      display: 'stack',
      icon: 'person',
      id: 'assigneeIds',
      kind: 'people',
      label: propertyLabels.assignees,
      placeholder: emptyValueLabels.display(propertyLabels.owner),
    },
    {
      allowEmpty: true,
      icon: 'priority',
      id: 'priority',
      kind: 'select',
      label: propertyLabels.priority,
      options: priorities.map((value) => ({
        appearance: { kind: 'priority', value },
        label: priorityLabels[value],
        value,
      })),
    },
    {
      allowClear: true,
      icon: 'due',
      id: 'dueAt',
      kind: 'date',
      label: propertyLabels.dueDate,
    },
    {
      allowEmpty: true,
      icon: 'project',
      id: 'kindId',
      kind: 'select',
      label: propertyLabels.project,
    },
    {
      icon: 'tags',
      id: 'tagIds',
      kind: 'tags',
      label: propertyLabels.tags,
    },
    {
      icon: 'visibility',
      id: 'visibility',
      kind: 'select',
      label: propertyLabels.visibility,
      options: visibilities.map((value) => ({
        icon: value,
        label: visibilityLabels[value],
        value,
      })),
    },
  ],
  defaults: ['status', 'assigneeIds', 'priority'],
  createMore: true,
  texts: {
    discardCancel: 'Continuar editando',
    discardConfirm: 'Descartar',
    discardDescription: 'O que você escreveu será perdido.',
    discardTitle: 'Descartar a tarefa?',
    cancel: 'Cancelar',
    createMore: 'Criar mais',
    moreProperties: 'Mais propriedades',
    saveFailed: 'Não foi possível salvar a tarefa.',
    submit: 'Criar tarefa',
    submitting: 'Criando',
    title: 'Nova tarefa',
    titleRequired: 'Dê um título à tarefa.',
  },
})

export type TaskRecordDialogSchema = typeof taskRecordDialogSchema
