import { Link, useParams } from '@tanstack/react-router'
import { StateSurface } from '@tc96/patterns'
import { buttonVariants } from '@tc96/ui/button'

/** The not-found surface of a note (unknown or another workspace's id): one neutral line and the way back to the notes (AC-47). */
export function NotesNotFound() {
  const { slug = '' } = useParams({ strict: false })
  return (
    <StateSurface
      kind="not-found"
      title="Não encontramos o que você procura."
      description={null}
      actions={
        <Link className={buttonVariants({ variant: 'outline' })} params={{ slug }} to="/$slug/notes">
          Voltar para as notas
        </Link>
      }
    />
  )
}
