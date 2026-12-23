/** The words of the app's screens, in pt-BR. The messages of a failed sign-in come from `@tc96/auth-actions`. */
export const vocabulary = {
  auth: {
    title: 'Entrar',
    email: 'E-mail',
    password: 'Senha',
    submit: 'Entrar',
    pending: 'Entrando…',
    signOut: 'Sair',
  },
  tasks: {
    title: 'Tasks',
    loading: 'Carregando as tasks…',
    empty: 'Nenhuma task ainda',
    completed: 'Concluída',
    open: 'Em aberto',
    retry: 'Tentar de novo',
    previous: 'Anterior',
    next: 'Próxima',
    failure: {
      'signed-out': 'Entre na sua conta para ver as tasks da sua organização.',
      'no-organization': 'Sua conta ainda não faz parte de nenhuma organização. Peça um convite a quem a administra.',
      failed: 'O servidor não respondeu como esperado. Tente de novo.',
    },
  },
} as const
