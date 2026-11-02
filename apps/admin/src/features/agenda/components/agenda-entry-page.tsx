import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, notFound, useParams } from '@tanstack/react-router'
import { Badge } from '@tc96/ui/badge'
import { Button, buttonVariants } from '@tc96/ui/button'
import { type ReactNode, useState } from 'react'
import { PermissionSurface, problemMessage, toProblem } from '../../core'
import {
  type CancelAgendaEntry,
  type UpdateAgendaEntry,
  useCancelAgendaEntry,
  useUpdateAgendaEntry,
} from '../api/agenda-mutations'
import { agendaEntryQueryOptions } from '../api/agenda-queries'
import { formatDateTime } from '../config/calendar'
import { agendaMessages } from '../config/messages'
import { agendaFormValuesOf } from '../forms/agenda-entry-form'
import { AgendaCancelDialog } from './agenda-cancel-dialog'
import { AgendaEntryForm } from './agenda-entry-form'
import { formatEntryRange } from './entry-range'

type AgendaEntryPageProps = {
  id: number
  /** The signed-in user: only the entry's organizer sees the edit and cancel controls (AC-60). */
  userId: number
  /** The record-group slot: L4g (documents) and L4h (activity, links, tags) fill it with their groups. */
  recordGroups?: ReactNode
  /** Replaceable in a test; the defaults are the server functions. */
  update?: UpdateAgendaEntry
  cancel?: CancelAgendaEntry
}

/**
 * One agenda entry, cancelled included: a cancelled entry opens and says when it was cancelled, it is never not
 * found (AC-30). Every member reads; the organizer alone edits or cancels (AC-60), and a 403 to a change shows the
 * permission surface instead (the api stays the authority). An absent entry is the route's not-found surface (AC-47).
 */
export function AgendaEntryPage({ id, userId, recordGroups, update, cancel }: AgendaEntryPageProps) {
  const { data: entry } = useSuspenseQuery(agendaEntryQueryOptions(id))
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [denied, setDenied] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const updateEntry = useUpdateAgendaEntry(id, update)
  const cancelEntry = useCancelAgendaEntry(id, cancel)
  const { slug = '' } = useParams({ strict: false })

  if (!entry) throw notFound()
  if (denied) return <PermissionSurface />
  const canChange = entry.organizerUserId === userId && !entry.cancelledAt

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} params={{ slug }} to="/$slug/agenda">
        Voltar para a agenda
      </Link>

      {editing ? (
        <section aria-label="Editar compromisso">
          <AgendaEntryForm
            defaultValues={agendaFormValuesOf(entry)}
            onCancel={() => setEditing(false)}
            onDenied={() => setDenied(true)}
            onSubmit={async (input) => {
              await updateEntry.mutateAsync(input)
              setEditing(false)
            }}
            submitLabel="Salvar"
          />
        </section>
      ) : (
        <article className="flex flex-col gap-4">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="font-semibold text-xl">{entry.title}</h1>
              <p className="text-muted-foreground text-sm">{formatEntryRange(entry)}</p>
            </div>
            {entry.cancelledAt ? (
              <Badge variant="secondary">Cancelado</Badge>
            ) : canChange ? (
              <div className="flex gap-2">
                <Button onClick={() => setEditing(true)} type="button" variant="outline">
                  Editar
                </Button>
                <Button onClick={() => setConfirming(true)} type="button" variant="destructive-outline">
                  Cancelar compromisso
                </Button>
              </div>
            ) : null}
          </header>
          {failure ? (
            <p className="text-destructive-foreground text-sm" role="alert">
              {failure}
            </p>
          ) : null}
          {entry.cancelledAt ? <p role="status">Cancelado em {formatDateTime(entry.cancelledAt)}</p> : null}
          {entry.location ? <p>Local: {entry.location}</p> : null}
          {entry.description ? <p className="whitespace-pre-line">{entry.description}</p> : null}
        </article>
      )}

      <AgendaCancelDialog
        onConfirm={async () => {
          setFailure(null)
          try {
            await cancelEntry.mutateAsync()
          } catch (error) {
            const problem = toProblem(error)
            if (problem.status === 403) setDenied(true)
            else setFailure(problemMessage(problem, agendaMessages))
          }
        }}
        onOpenChange={setConfirming}
        open={confirming}
      />

      <section aria-label="Registros" data-slot="agenda-record-groups">
        {recordGroups}
      </section>
    </div>
  )
}
