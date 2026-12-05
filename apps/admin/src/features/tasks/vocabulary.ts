/** The words of the tasks screens, in pt-BR. */
export const tasksVocabulary = {
  title: 'Tasks',
  description: 'As tarefas da sua organização.',
  total: (count: number) => (count === 1 ? '1 task' : `${count} tasks`),
  previous: 'Anterior',
  next: 'Próxima',
  back: 'Voltar para as tasks',
  completed: 'Concluída',
  open: 'Em aberto',
  toggled: (completed: boolean) => (completed ? 'Task concluída.' : 'Task reaberta.'),
  create: {
    label: 'Nova task',
    hint: 'Um título de 1 a 200 caracteres.',
    submit: 'Criar task',
    done: 'Task criada.',
    failed: 'Não foi possível criar a task. Tente de novo.',
  },
  empty: {
    title: 'Nenhuma task ainda',
    description: 'Crie a primeira task da sua organização.',
  },
  forbidden: 'Você não tem permissão para ver as tasks desta organização.',
  subject: 'ver as tasks',
  notFound: 'Esta task não existe ou não pertence à sua organização.',
  failed: 'Não foi possível carregar as tasks. Tente de novo.',
  saveFailed: 'Não foi possível salvar a task. Tente de novo.',
} as const
