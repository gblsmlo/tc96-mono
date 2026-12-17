import { type PlatformRole, platformRoleSchema } from '@tc96/auth-schemas/access'

const { admin, user } = platformRoleSchema.enum

/** The name of each platform role, as the admin shows it; keyed by the platform roles of `@tc96/auth-schemas/access`. */
const platformRoleLabels = {
  [admin]: 'Admin da plataforma',
  [user]: 'Pessoa',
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
