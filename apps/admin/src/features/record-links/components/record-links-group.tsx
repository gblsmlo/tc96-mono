import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import type { RecordLinkResponse } from '@tc96/links/contract'
import { LINKABLE_TYPES } from '@tc96/records/contract/query'
import { Badge } from '@tc96/ui/badge'
import { Button } from '@tc96/ui/button'
import { useId, useState } from 'react'
import { problemMessage, toProblem } from '../../core'
import { useRecordLinksApi } from '../api/record-links-api'
import { recordLinksQueries } from '../api/record-links-queries'
import { useRemoveRecordLink } from '../api/use-record-link-mutations'
import {
  LINKS_EMPTY_MESSAGE,
  LINKS_LOAD_ERROR_MESSAGE,
  LINKS_LOADING_MESSAGE,
  LINKS_RETRY_LABEL,
  LINKS_TITLE,
  linkMessages,
  linkTypeLabels,
  PICKER_CLOSE_LABEL,
  PICKER_OPEN_LABEL,
  unlinkLabel,
} from '../config/messages'
import type { LinkTarget } from '../lib/target'
import { LinkPicker } from './link-picker'

/** The other record's own page: a task opens at its tasks route, an agenda entry at its agenda route (AC-42). */
function OtherLink({ other }: { other: RecordLinkResponse['other'] }) {
  const { slug = '' } = useParams({ strict: false })
  const id = String(other.id)
  return other.type === 'agenda_entry' ? (
    <Link className="truncate text-sm underline underline-offset-2" params={{ slug, id }} to="/$slug/agenda/$id">
      {other.title}
    </Link>
  ) : (
    <Link className="truncate text-sm underline underline-offset-2" params={{ slug, id }} to="/$slug/tasks/$id">
      {other.title}
    </Link>
  )
}

function LinkRow({ link, target }: { link: RecordLinkResponse; target: LinkTarget }) {
  const remove = useRemoveRecordLink(target)
  const type = link.other.type === 'agenda_entry' ? 'agenda_entry' : 'task'
  return (
    <li className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <Badge variant="secondary">{linkTypeLabels[type]}</Badge>
        <OtherLink other={link.other} />
      </div>
      <Button
        aria-label={unlinkLabel(link.other.title)}
        disabled={remove.isPending}
        onClick={() => remove.mutate(link)}
        size="xs"
        variant="ghost"
      >
        Remover
      </Button>
      {remove.isError ? (
        <p className="w-full text-destructive-foreground text-sm" role="alert">
          {problemMessage(toProblem(remove.error), linkMessages)}
        </p>
      ) : null}
    </li>
  )
}

function Links({ target }: { target: LinkTarget }) {
  const api = useRecordLinksApi()
  const titleId = useId()
  const [picking, setPicking] = useState(false)
  const { data, isPending, isError, refetch } = useQuery(recordLinksQueries.record(target, api))
  const links = data ?? []

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium text-base" id={titleId}>
          {LINKS_TITLE}
        </h2>
        <Button onClick={() => setPicking((open) => !open)} size="xs" variant="outline">
          {picking ? PICKER_CLOSE_LABEL : PICKER_OPEN_LABEL}
        </Button>
      </div>

      {isPending ? (
        <p className="text-muted-foreground text-sm" role="status">
          {LINKS_LOADING_MESSAGE}
        </p>
      ) : isError ? (
        <div className="flex items-center gap-2">
          <p className="text-destructive-foreground text-sm" role="alert">
            {LINKS_LOAD_ERROR_MESSAGE}
          </p>
          <Button onClick={() => refetch()} size="xs" variant="outline">
            {LINKS_RETRY_LABEL}
          </Button>
        </div>
      ) : links.length === 0 ? (
        <p className="text-muted-foreground text-sm">{LINKS_EMPTY_MESSAGE}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {links.map((link) => (
            <LinkRow key={link.id} link={link} target={target} />
          ))}
        </ul>
      )}

      {picking ? <LinkPicker links={links} onLinked={() => setPicking(false)} target={target} /> : null}
    </section>
  )
}

/**
 * The links group of a task or an agenda entry: the records it is linked to, each opening the other, with a remove
 * action and a picker that offers tasks and agenda entries (AC-42, AC-64). A link shows on both records, so a write
 * refreshes both ends' lists. The read is a plain query with its own loading and failure lines, so the group never
 * blocks the page it sits in. A type that takes no link (a note, a document) renders nothing.
 */
export function RecordLinksGroup({ target }: { target: LinkTarget }) {
  if (!(LINKABLE_TYPES as readonly string[]).includes(target.type)) return null
  return <Links target={target} />
}
