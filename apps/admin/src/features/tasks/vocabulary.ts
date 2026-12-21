import { propertyLabels, ptBRVocabularyLabels } from '@tc96/ui/lib/vocabulary'

const { status, viewSettings } = ptBRVocabularyLabels

/** The words of the `Tasks` block that differ from its own: the admin says "task", the block "tarefa". */
const collection = {
  labels: {
    columns: { status: 'Status', title: 'Task', updated: 'Atualizada' },
    actions: { complete: 'Concluir', status: 'Status' },
    groupings: { status: 'Status' },
    views: { all: 'Todas as tasks' },
  },
  texts: {
    empty: 'Nenhuma task ainda.',
    emptyColumn: 'Nenhuma task nesta coluna.',
    emptyFiltered: 'Nenhuma task com esses filtros.',
    errorTitle: 'Não foi possível carregar as tasks',
    loading: 'Carregando as tasks',
    openRecord: 'Abrir a task: {label}',
    pagination: 'Páginas das tasks',
    selectAll: 'Selecionar todas as tasks',
    selectedCount: { one: '{count} task selecionada', other: '{count} tasks selecionadas' },
    selectionActions: 'Ações das tasks selecionadas',
    title: 'Todas as tasks',
    toolbar: 'Controles das tasks',
  },
} as const

/** The words of the tasks screens, in pt-BR. */
export const tasksVocabulary = {
  title: 'Tasks',
  description: 'As tarefas da sua organização.',
  collection,
  back: 'Voltar para as tasks',
  completed: 'Concluída',
  open: 'Em aberto',
  toggled: (completed: boolean, count = 1) => {
    if (count === 1) return completed ? 'Task concluída.' : 'Task reaberta.'
    return completed ? `${count} tasks concluídas.` : `${count} tasks reabertas.`
  },
  create: { label: 'Nova task' },
  dialog: {
    title: 'Nova task',
    titleLabel: 'Título',
    titlePlaceholder: 'Título da task',
    cancel: 'Cancelar',
    createMore: 'Criar mais',
    submit: 'Criar task',
    submitting: 'Criando…',
    done: 'Task criada.',
    failed: 'Não foi possível criar a task. Tente de novo.',
  },
  preview: {
    close: 'Fechar',
    expand: 'Abrir a task',
    fallbackTitle: 'Task',
    properties: viewSettings.properties,
    status: 'Status',
    statuses: { done: status.done, todo: status.todo },
    state: {
      errorTitle: 'Não foi possível carregar a task',
      loading: 'Carregando a task',
      notFoundTitle: 'Task não encontrada',
      notFoundDescription: 'Ela pode ter mudado de página ou não pertencer mais à sua organização.',
      retry: 'Tentar de novo',
    },
    register: {
      title: 'Registro',
      id: 'ID',
      copy: 'Copiar',
      createdAt: propertyLabels.createdAt,
      updatedAt: 'Atualizado em',
      loading: 'Carregando registro',
      empty: 'Nenhum registro ainda',
    },
  },
  forbidden: 'Você não tem permissão para ver as tasks desta organização.',
  subject: 'ver as tasks',
  notFound: 'Esta task não existe ou não pertence à sua organização.',
  failed: 'Não foi possível carregar as tasks. Tente de novo.',
  saveFailed: 'Não foi possível salvar a task. Tente de novo.',
} as const
