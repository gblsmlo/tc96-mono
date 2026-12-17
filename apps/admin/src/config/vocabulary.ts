/**
 * The words the admin's layouts and features share, in pt-BR: the shell, the navigation and the access-denied
 * content. The words of one capability live in its own `features/<capability>/vocabulary.ts`, beside the
 * screens that show them, so a feature moves or goes away with its words.
 */
export const vocabulary = {
  shell: {
    brand: 'tc96',
    dismiss: 'Fechar aviso',
    settings: 'Configurações',
    organizations: { switch: 'Trocar organização', group: 'Organizações', create: 'Nova organização' },
  },
  navigation: {
    members: 'Membros',
    roles: 'Papéis',
    invitations: 'Convites',
    tasks: 'Tasks',
    documents: 'Documentos',
    workspaces: 'Workspaces',
    platform: 'Plataforma',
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
} as const
