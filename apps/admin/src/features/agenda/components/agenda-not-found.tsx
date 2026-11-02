import { Link, useParams } from '@tanstack/react-router'
import { StateSurface } from '@tc96/patterns'
import { buttonVariants } from '@tc96/ui/button'

/** The not-found surface of an agenda entry (unknown or another workspace's id): one neutral line and the way back to the agenda (AC-47). */
export function AgendaNotFound() {
  const { slug = '' } = useParams({ strict: false })
  return (
    <StateSurface
      kind="not-found"
      title="Não encontramos o que você procura."
      description={null}
      actions={
        <Link className={buttonVariants({ variant: 'outline' })} params={{ slug }} to="/$slug/agenda">
          Voltar para a agenda
        </Link>
      }
    />
  )
}
