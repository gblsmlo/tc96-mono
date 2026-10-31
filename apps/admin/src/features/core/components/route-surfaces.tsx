import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { Link, type LinkProps, useRouter } from '@tanstack/react-router'
import { StateSurface } from '@tc96/patterns'
import { Button, buttonVariants } from '@tc96/ui/button'
import { problemMessage } from '../api/messages'
import { toProblem } from '../api/problem'
import { coreMessages } from '../config/messages'

/** The screen of a read that answered 404 or a route that does not exist: one neutral line and a way back to the list. */
export function NotFoundSurface({ to = '/', label = 'Voltar ao início' }: { to?: LinkProps['to']; label?: string }) {
  return (
    <StateSurface
      kind="not-found"
      title="Não encontramos o que você procura."
      description={null}
      actions={
        <Link to={to} className={buttonVariants({ variant: 'outline' })}>
          {label}
        </Link>
      }
    />
  )
}

/** The screen of a read the user may not see (403). */
export function PermissionSurface() {
  return (
    <StateSurface
      kind="permission"
      title="Sem permissão"
      description="Você não tem permissão para ver esta página. Peça acesso a quem administra o workspace."
    />
  )
}

/** The screen of a read that failed (5xx or network), with a retry that refetches. */
export function ErrorSurface({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <StateSurface
      kind="error"
      title="Não foi possível carregar"
      description={message}
      actions={
        <Button variant="outline" onClick={onRetry}>
          Tentar de novo
        </Button>
      }
    />
  )
}

/**
 * The default `errorComponent` of the router: what failed decides the screen. 403 is the permission surface and
 * 404 the not-found one; anything else is the error surface, whose retry clears the failed queries and reruns the
 * route's loaders (ADR-0005 §6). The api's own text is never shown.
 */
export function RouteError({ error }: { error: unknown }) {
  const router = useRouter()
  const { reset } = useQueryErrorResetBoundary()
  const problem = toProblem(error)
  if (problem.status === 403) return <PermissionSurface />
  if (problem.status === 404) return <NotFoundSurface />
  return (
    <ErrorSurface
      message={problemMessage(problem, coreMessages)}
      onRetry={() => {
        reset()
        void router.invalidate()
      }}
    />
  )
}

/** The default `notFoundComponent` of the router. A route that has a list passes it to `NotFoundSurface` itself. */
export function RouteNotFound() {
  return <NotFoundSurface />
}
