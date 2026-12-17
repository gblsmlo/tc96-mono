import { type Role, roleSchema } from '@tc96/auth-schemas/access'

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
