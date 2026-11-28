/**
 * The words of the admin's screens, in pt-BR, in one place: a screen reads its text from here instead of writing it
 * inline, so a wording change is one edit and every screen says a thing the same way. Grouped by the layout or the
 * capability that shows them.
 */
export const vocabulary = {
  shell: {
    brand: 'tc96',
    dismiss: 'Fechar aviso',
  },
  navigation: {
    users: 'Usuários',
    tasks: 'Tasks',
  },
  access: {
    title: 'Sem permissão',
    reason: {
      'no-organization':
        'Sua conta ainda não faz parte de nenhuma organização. Peça um convite a quem administra uma organização.',
      'missing-permission': (subject: string) =>
        `O seu papel na organização ativa não permite ${subject}. Peça acesso a quem administra a organização.`,
      unknown: 'O acesso foi recusado. Peça acesso a quem administra a sua organização.',
    },
    newSession: 'Se você acabou de receber acesso, ou se a sua sessão é de antes desta versão, saia e entre de novo.',
    checkAgain: 'Verificar de novo',
    retry: 'Tentar de novo',
  },
  users: {
    title: 'Usuários',
    edit: 'Editar usuário',
    total: (count: number) => `${count} usuários`,
    previous: 'Anterior',
    next: 'Próxima',
    forbidden: 'Você não tem permissão para gerenciar usuários.',
    subject: 'gerenciar usuários',
    notFound: 'Usuário não encontrado.',
    failed: 'Não foi possível carregar os usuários. Confira a busca ou tente de novo.',
    back: 'Voltar para a lista',
    form: {
      name: {
        label: 'Nome',
        hint: 'Nome completo, de 2 a 120 caracteres.',
        invalid: 'Nome deve ter de 2 a 120 caracteres.',
      },
      theme: { label: 'Tema', light: 'Claro', dark: 'Escuro', system: 'Sistema' },
      notifications: { email: 'Notificações por email', sms: 'Notificações por SMS' },
      addresses: {
        legend: 'Endereços',
        label: 'Rótulo',
        street: 'Rua',
        city: 'Cidade',
        zip: 'CEP',
        zipInvalid: 'CEP deve ter de 4 a 10 dígitos.',
        remove: 'Remover',
        add: 'Adicionar endereço',
      },
      unsaved: (count: number) => (count === 1 ? '1 alteração não salva' : `${count} alterações não salvas`),
      submit: 'Salvar',
      submitting: 'Salvando…',
      saved: 'Usuário atualizado.',
      notMember: 'Este usuário não faz mais parte da sua organização.',
      forbidden: 'Você não tem permissão para alterar usuários desta organização.',
      failed: 'Não foi possível salvar o usuário. Tente de novo.',
    },
    email: {
      label: 'E-mail',
      note: 'O e-mail só pode ser trocado pela própria pessoa.',
    },
  },
  tasks: {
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
  },
} as const
