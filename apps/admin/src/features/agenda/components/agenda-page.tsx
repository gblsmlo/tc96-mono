import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { StateSurface } from '@tc96/patterns'
import { Badge } from '@tc96/ui/badge'
import { Button, buttonVariants } from '@tc96/ui/button'
import { useState } from 'react'
import { PermissionSurface } from '../../core'
import { agendaListQueryOptions } from '../api/agenda-queries'
import { type CreateAgendaEntry, useCreateAgendaEntry } from '../api/agenda-mutations'
import { agendaWindow, formatMonth, monthOf, shiftMonth } from '../config/calendar'
import { emptyAgendaFormValues } from '../forms/agenda-entry-form'
import type { AgendaSearch } from '../route/search'
import { AgendaEntryForm } from './agenda-entry-form'
import { AgendaToolbar } from './agenda-toolbar'
import { formatEntryRange } from './entry-range'

/**
 * The agenda of one month: every entry that overlaps it, cancelled ones included, each linking to its page. Every
 * member reads; the form to create an entry sits behind "Novo compromisso". The month and the tag filter are the URL's
 * (`month`, `tag`); moving to another month keeps the tag.
 */
export function AgendaPage({
  slug,
  month,
  tag,
  onSearchChange,
  create,
}: {
  slug: string
  month?: string
  tag?: number
  onSearchChange: (search: AgendaSearch) => void
  create?: CreateAgendaEntry
}) {
  // The month is read once per mount: a page left open across midnight keeps its month until the URL says otherwise.
  const [now] = useState(() => new Date())
  const shown = month ?? monthOf(now)
  const { data: entries } = useSuspenseQuery(agendaListQueryOptions(agendaWindow(month, now), tag))
  const [creating, setCreating] = useState(false)
  const [denied, setDenied] = useState(false)
  const createEntry = useCreateAgendaEntry(create)
  const sorted = [...entries].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-semibold text-xl">Agenda</h1>
        <Button onClick={() => setCreating(true)} type="button">
          Novo compromisso
        </Button>
      </header>

      <nav aria-label="Mês" className="flex items-center justify-between gap-2">
        <Link
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
          params={{ slug }}
          search={{ month: shiftMonth(shown, -1), tag }}
          to="/$slug/agenda"
        >
          Mês anterior
        </Link>
        <h2 className="font-medium capitalize">{formatMonth(shown)}</h2>
        <Link
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
          params={{ slug }}
          search={{ month: shiftMonth(shown, 1), tag }}
          to="/$slug/agenda"
        >
          Próximo mês
        </Link>
      </nav>

      <AgendaToolbar onSearchChange={onSearchChange} search={{ month, tag }} />

      {denied ? (
        <PermissionSurface />
      ) : creating ? (
        <section aria-label="Novo compromisso" className="rounded-xl border p-4">
          <AgendaEntryForm
            defaultValues={emptyAgendaFormValues(now)}
            onCancel={() => setCreating(false)}
            onDenied={() => setDenied(true)}
            onSubmit={async (input) => {
              await createEntry.mutateAsync(input)
              setCreating(false)
            }}
            submitLabel="Criar compromisso"
          />
        </section>
      ) : null}

      {sorted.length === 0 ? (
        <StateSurface
          description="Crie um compromisso para vê-lo aqui."
          kind="empty"
          title={`Nenhum compromisso em ${formatMonth(shown)}`}
        />
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {sorted.map((entry) => (
            <li className="flex flex-wrap items-center justify-between gap-2 p-4" key={entry.id}>
              <div className="flex flex-col">
                <Link
                  className={entry.cancelledAt ? 'font-medium text-muted-foreground line-through' : 'font-medium'}
                  params={{ slug, id: String(entry.id) }}
                  to="/$slug/agenda/$id"
                >
                  {entry.title}
                </Link>
                <span className="text-muted-foreground text-sm">{formatEntryRange(entry)}</span>
              </div>
              {entry.cancelledAt ? <Badge variant="secondary">Cancelado</Badge> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
