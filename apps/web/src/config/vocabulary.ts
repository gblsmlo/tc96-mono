/**
 * The words of the web's product screens, in pt-BR, in one place: a screen reads its text from here instead of
 * writing it inline, so a wording change is one edit and every screen says a thing the same way. Grouped by the
 * capability or the layout that shows them.
 *
 * The auth screens take their messages from the auth family (`authFeedback` of `@tc96/auth-actions`), not from here;
 * only the label of the sign-out control lives here.
 */
export const vocabulary = {
  workspace: {
    brand: 'tc96',
    dismiss: 'Fechar aviso',
  },
  auth: {
    signOut: {
      idle: 'Sair',
      pending: 'Saindo…',
    },
  },
  tasks: {
    title: 'Tasks',
    description: 'As tarefas da sua organização.',
    total: (count: number) => (count === 1 ? '1 task' : `${count} tasks`),
    loading: 'Carregando as tasks…',
    previous: 'Anterior',
    next: 'Próxima',
    back: 'Voltar para as tasks',
    create: {
      label: 'Nova task',
      hint: 'Um título de 1 a 200 caracteres.',
      submit: 'Criar task',
      done: 'Task criada.',
    },
    completed: 'Concluída',
    open: 'Em aberto',
    toggled: (completed: boolean) => (completed ? 'Task concluída.' : 'Task reaberta.'),
    empty: {
      title: 'Nenhuma task ainda',
      description: 'Crie a primeira task da sua organização.',
    },
    error: {
      title: 'Não foi possível abrir as tasks',
      'signed-out': 'Entre na sua conta para ver as tasks da sua organização.',
      'no-organization': 'Sua conta ainda não faz parte de nenhuma organização. Peça um convite a quem a administra.',
      'not-found': 'Esta task não existe ou não pertence à sua organização.',
      failed: 'O servidor não respondeu como esperado. Tente de novo.',
      signIn: 'Entrar',
      retry: 'Tentar de novo',
    },
  },
} as const
