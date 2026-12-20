import { type PlatformRole, platformRoleSchema, type Role, roleSchema } from '@tc96/auth-schemas/access'

/** The words of the admin's session screens and its sign-out control, in pt-BR. */
export const authVocabulary = {
  signOut: {
    idle: 'Sair',
    pending: 'Saindo…',
    failed: 'Não foi possível sair. Tente de novo.',
  },
  session: {
    title: 'Sessão',
    failed: 'Não foi possível verificar a sessão.',
  },
} as const

const { owner, admin, member } = roleSchema.enum

/** The name of each role, as the admin shows it; keyed by the roles of `@tc96/auth-schemas/access`. */
const roleLabels = {
  [owner]: 'Proprietário',
  [admin]: 'Administrador',
  [member]: 'Membro',
} satisfies Record<Role, string>

/** The words of the organization screens, in pt-BR. */
export const organizationVocabulary = {
  onboarding: {
    title: 'Crie a sua organização',
    description: 'Dê um nome à organização em que você vai trabalhar. Você será a pessoa proprietária dela.',
    name: {
      label: 'Nome da organização',
      hint: 'De 2 a 80 caracteres. Dá para mudar depois.',
      invalid: 'O nome deve ter de 2 a 80 caracteres.',
    },
    submit: 'Criar organização',
    submitting: 'Criando…',
    refused: 'Não foi possível criar a organização com esse nome. Tente outro.',
    failed: 'Não foi possível criar a organização. Tente de novo.',
  },
  invitations: {
    title: 'Convites',
    description: 'Convide pessoas por e-mail e acompanhe os convites que ainda não foram respondidos.',
    subject: 'ver os convites',
    empty: 'Nenhum convite pendente.',
    columns: { email: 'E-mail', role: 'Papel', expiresAt: 'Vence em' },
    expiresAt: (value: string) =>
      new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)),
    cancel: 'Cancelar convite',
    cancelOf: (email: string) => `Cancelar o convite de ${email}`,
    cancelled: 'Convite cancelado.',
    cancelFailed: 'Não foi possível cancelar o convite. Tente de novo.',
    forbidden: 'O seu papel nesta organização não permite convidar.',
    failed: 'Não foi possível carregar os convites. Tente de novo.',
  },
  members: {
    title: 'Papéis',
    description: 'Quem faz parte da organização ativa e o papel de cada pessoa.',
    subject: 'ver os membros',
    forbidden: 'Só quem faz parte da organização vê os membros dela.',
    columns: { name: 'Nome', email: 'E-mail', role: 'Papel' },
    you: 'você',
    roleOf: (name: string) => `Papel de ${name}`,
    remove: 'Remover',
    removeOf: (name: string) => `Remover ${name} da organização`,
    roleChanged: (name: string) => `Papel de ${name} alterado.`,
    removed: (name: string) => `${name} foi removida da organização.`,
    refused: 'O seu papel não permite essa mudança para essa pessoa.',
    failed: 'Não foi possível carregar os membros. Tente de novo.',
    writeFailed: 'Não foi possível concluir a mudança. Tente de novo.',
  },
  invite: {
    title: 'Convidar pessoa',
    email: { label: 'E-mail', invalid: 'Informe um e-mail válido.' },
    role: { label: 'Papel' },
    submit: 'Enviar convite',
    submitting: 'Enviando…',
    sent: (email: string) => `Convite enviado para ${email}.`,
    forbidden: 'O seu papel nesta organização não permite convidar.',
    refusal: {
      USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION: 'Esse e-mail já tem um convite pendente.',
      USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: 'Essa pessoa já faz parte da organização.',
    } as Record<string, string>,
    failed: 'Não foi possível enviar o convite. Tente de novo.',
  },
  roles: roleLabels,
} as const

const platformRole = platformRoleSchema.enum

/** The name of each platform role, as the admin shows it; keyed by the platform roles of `@tc96/auth-schemas/access`. */
const platformRoleLabels = {
  [platformRole.admin]: 'Admin da plataforma',
  [platformRole.user]: 'Pessoa',
} satisfies Record<PlatformRole, string>

/** The words of the platform screen, in pt-BR. */
export const platformVocabulary = {
  title: 'Plataforma',
  description: 'Todas as pessoas, de qualquer organização. Banir encerra as sessões e impede a entrada.',
  forbidden: 'Só quem administra a plataforma vê esta tela.',
  newSession: 'Se você acabou de receber esse papel, saia e entre de novo.',
  failed: 'Não foi possível carregar as pessoas. Tente de novo.',
  columns: { name: 'Nome', email: 'E-mail', role: 'Papel na plataforma', status: 'Situação' },
  active: 'Ativa',
  banned: 'Banida',
  you: 'você',
  ban: 'Banir',
  banOf: (name: string) => `Banir ${name}`,
  bannedDone: (name: string) => `${name} foi banida: as sessões dela acabaram.`,
  unban: 'Desbanir',
  unbanOf: (name: string) => `Desbanir ${name}`,
  unbannedDone: (name: string) => `${name} pode entrar de novo.`,
  refused: 'O seu papel na plataforma não permite essa mudança.',
  writeFailed: 'Não foi possível concluir a mudança. Tente de novo.',
  roles: platformRoleLabels,
} as const

/** The words of the workspaces screen, in pt-BR. */
export const workspacesVocabulary = {
  title: 'Workspaces',
  description: 'Grupos de pessoas dentro da organização ativa.',
  subject: 'ver os workspaces',
  forbidden: 'Só quem faz parte da organização vê os workspaces dela.',
  failed: 'Não foi possível carregar os workspaces. Tente de novo.',
  empty: 'Nenhum workspace ainda.',
  create: {
    title: 'Criar workspace',
    label: 'Nome do workspace',
    invalid: 'O nome deve ter de 2 a 80 caracteres.',
    submit: 'Criar workspace',
    submitting: 'Criando…',
    created: (name: string) => `Workspace ${name} criado.`,
  },
  workspace: {
    listOf: (name: string) => `Workspace ${name}`,
    rename: 'Renomear',
    renameOf: (name: string) => `Novo nome de ${name}`,
    renamed: (name: string) => `Workspace renomeado para ${name}.`,
    delete: 'Apagar',
    deleteOf: (name: string) => `Apagar o workspace ${name}`,
    deleted: (name: string) => `Workspace ${name} apagado.`,
    notInside: 'Você não está neste workspace: só quem está nele vê os membros.',
    noMembers: 'Ninguém neste workspace.',
    you: 'você',
    add: 'Pôr no workspace',
    addWho: (name: string) => `Pessoa para pôr em ${name}`,
    added: (person: string, name: string) => `${person} entrou em ${name}.`,
    remove: 'Tirar',
    removeOf: (person: string, name: string) => `Tirar ${person} de ${name}`,
    removed: (person: string, name: string) => `${person} saiu de ${name}.`,
  },
  refused: 'O seu papel não permite essa mudança.',
  refusal: {
    UNABLE_TO_REMOVE_LAST_TEAM: 'A organização precisa de pelo menos um workspace.',
    USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: 'Essa pessoa não faz parte da organização.',
  } as Record<string, string>,
  writeFailed: 'Não foi possível concluir a mudança. Tente de novo.',
} as const
