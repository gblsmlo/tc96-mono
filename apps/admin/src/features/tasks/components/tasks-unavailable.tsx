import { Button } from '@tc96/ui/button'
import type { ForbiddenReason } from '../../users'

const WHY: Record<ForbiddenReason, string> = {
  'no-organization':
    'Sua conta ainda não faz parte de nenhuma organização. Peça um convite a quem administra uma organização.',
  'missing-permission': 'O seu papel na organização ativa não permite ver as tasks. Peça acesso a quem a administra.',
  unknown: 'O acesso foi recusado. Peça acesso a quem administra a sua organização.',
}

type TasksUnavailableProps = {
  reason: ForbiddenReason
  /** Reloads the route's data (`router.invalidate()`): shown for `no-organization` only, after an invitation lands. */
  onCheckAgain?: () => void
}

/**
 * The 403 state of the tasks screen. Every role holds the `task` actions (TASKS-01), so in practice it shows for a
 * visitor with no organization yet; `missing-permission` stays for an api of another version.
 */
export function TasksUnavailable({ reason, onCheckAgain }: TasksUnavailableProps) {
  return (
    <main data-testid="tasks-unavailable">
      <h1>Tasks</h1>
      <p role="status">{WHY[reason]}</p>
      {reason === 'no-organization' && onCheckAgain && (
        <Button type="button" variant="outline" onClick={onCheckAgain}>
          Verificar de novo
        </Button>
      )}
    </main>
  )
}
