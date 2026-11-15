import { Button } from '@tc96/ui/button'
import type { ForbiddenReason } from '../api/forbidden'

const WHY: Record<ForbiddenReason, string> = {
  'no-organization':
    'Sua conta ainda não faz parte de nenhuma organização. Peça um convite a quem administra uma organização.',
  'missing-permission':
    'O seu papel na organização ativa não permite gerenciar usuários. Peça acesso a quem administra a organização.',
  unknown: 'O acesso foi recusado. Peça acesso a quem administra a sua organização.',
}

type NoPermissionProps = {
  reason: ForbiddenReason
  /** Reloads the route's data (`router.invalidate()`): shown for `no-organization` only, after an invitation lands. */
  onCheckAgain?: () => void
}

/**
 * The 403 state of the users screens: a page of its own, with its `<h1>`, that says why and what the visitor can do.
 * The message is a status, not an alert: it is the content of the page, not an interruption. Checking again helps only
 * a visitor with no organization, once an invitation is accepted; a role changes only by someone else's act, and an
 * older session (from before this release, or one that lost its active organization) by signing out and in again.
 */
export function NoPermission({ reason, onCheckAgain }: NoPermissionProps) {
  return (
    <main data-testid="no-permission">
      <h1>Sem permissão</h1>
      <p role="status">Você não tem permissão para gerenciar usuários.</p>
      <p>{WHY[reason]}</p>
      <p>Se você acabou de receber acesso, ou se a sua sessão é de antes desta versão, saia e entre de novo.</p>
      {reason === 'no-organization' && onCheckAgain && (
        <Button type="button" variant="outline" onClick={onCheckAgain}>
          Verificar de novo
        </Button>
      )}
    </main>
  )
}
