import { Button } from '@tc96/ui/button'
import { vocabulary } from '../../../config/vocabulary'
import type { ForbiddenReason } from '../api/forbidden'

type NoPermissionProps = {
  reason: ForbiddenReason
  /** What the visitor may not do, as a sentence: "Você não tem permissão para gerenciar usuários." */
  statement: string
  /** The same act, as the role's missing grant reads it: "gerenciar usuários". */
  subject: string
  /** Reloads the route's data (`router.invalidate()`): shown for `no-organization` only, after an invitation lands. */
  onCheckAgain?: () => void
}

/**
 * Why the api refused a screen with 403 (AUTHZ-01), and what the visitor can do: the content of an error page, inside
 * its workspace layout, which carries the title. The message is a status, not an alert: it is the screen's content,
 * not an interruption. Checking again helps only a visitor with no organization, once an invitation is accepted; a
 * role changes only by someone else's act, and an older session by signing out and in again.
 */
export function NoPermission({ reason, statement, subject, onCheckAgain }: NoPermissionProps) {
  const why =
    reason === 'missing-permission' ? vocabulary.access.reason[reason](subject) : vocabulary.access.reason[reason]
  return (
    <div className="space-y-3" data-testid="no-permission">
      <p role="status">{statement}</p>
      <p>{why}</p>
      <p>{vocabulary.access.newSession}</p>
      {reason === 'no-organization' && onCheckAgain ? (
        <Button onClick={onCheckAgain} type="button" variant="outline">
          {vocabulary.access.checkAgain}
        </Button>
      ) : null}
    </div>
  )
}
