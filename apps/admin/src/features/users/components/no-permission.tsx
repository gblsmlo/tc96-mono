import type { ForbiddenReason } from '../api/forbidden'

const WHAT_TO_DO: Record<ForbiddenReason, string> = {
  'no-organization':
    'Sua conta ainda não faz parte de nenhuma organização. Peça um convite a quem administra a sua organização, ou crie uma organização pela api para ser o dono dela.',
  'missing-permission':
    'O seu papel na organização ativa não permite gerenciar usuários. Peça acesso a quem administra a organização.',
}

/**
 * The 403 state of the users screens: the api refused, and trying again would not change that, so there is no retry
 * button. It says why and what the visitor can do.
 */
export function NoPermission({ reason }: { reason: ForbiddenReason }) {
  return (
    <section role="alert" data-testid="no-permission">
      <h1>Sem permissão</h1>
      <p>Você não tem permissão para gerenciar usuários.</p>
      <p>{WHAT_TO_DO[reason]}</p>
    </section>
  )
}
