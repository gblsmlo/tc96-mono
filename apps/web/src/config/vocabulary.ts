import { type Role, roleSchema } from '@tc96/auth-schemas/access'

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
    invitation: {
      title: 'Convite',
      loading: 'Abrindo o convite…',
      invalid: 'Este link de convite está incompleto. Abra de novo o link do e-mail.',
      signedOut: {
        title: 'Você recebeu um convite',
        description: 'Entre ou crie uma conta com o e-mail que recebeu o convite para ver de qual organização ele é.',
        signIn: 'Entrar',
        signUp: 'Criar conta',
      },
      ready: {
        title: (organization: string) => `Convite para ${organization}`,
        description: (inviter: string, role: string) => `${inviter} convidou você para entrar como ${role}.`,
        accept: 'Aceitar convite',
        accepting: 'Aceitando…',
        reject: 'Recusar',
      },
      accepted: 'Convite aceito. Abrindo a organização…',
      rejected: 'Convite recusado. Você não entrou na organização.',
      roles: {
        [roleSchema.enum.owner]: 'proprietário',
        [roleSchema.enum.admin]: 'administrador',
        [roleSchema.enum.member]: 'membro',
      } satisfies Record<Role, string>,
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
