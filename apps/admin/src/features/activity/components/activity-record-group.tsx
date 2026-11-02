import { useQuery } from '@tanstack/react-query'
import { ACTIVITY_SUBJECT_TYPES } from '@tc96/records/contract/query'
import { Button } from '@tc96/ui/button'
import { useId, useState } from 'react'
import { activityQueries } from '../api/activity-queries'
import { useActivityApi } from '../api/activity-api'
import {
  ACTIVITY_EMPTY_MESSAGE,
  ACTIVITY_LOAD_ERROR_MESSAGE,
  ACTIVITY_LOADING_MESSAGE,
  ACTIVITY_MORE_LABEL,
  ACTIVITY_PAGE_SIZE,
  ACTIVITY_RETRY_LABEL,
  ACTIVITY_TITLE,
} from '../config/messages'
import { type DescribedEvent, describeEvent } from '../lib/describe-event'
import type { ActivityTarget } from '../lib/target'
import { formatInstant } from '../lib/describe-event'

function EventItem({ event }: { event: DescribedEvent }) {
  return (
    <li className="flex flex-col gap-1 border-border border-l-2 pl-3">
      <p className="text-sm">
        <span className="font-medium">{event.title}</span>
        <span className="text-muted-foreground">
          {' '}
          · {event.actor} · <time dateTime={event.at.toISOString()}>{formatInstant(event.at)}</time>
        </span>
      </p>
      {event.changes.length > 0 ? (
        <ul className="flex flex-col gap-0.5 text-muted-foreground text-sm">
          {event.changes.map((change) => (
            <li key={change.field}>
              <span className="font-medium text-foreground">{change.label}</span>
              {change.from !== undefined && change.to !== undefined ? (
                <>
                  : de {change.from} para {change.to}
                </>
              ) : (
                <>: alterado</>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  )
}

function Trail({ target }: { target: ActivityTarget }) {
  const api = useActivityApi()
  const titleId = useId()
  const { data, isPending, isError, refetch } = useQuery(activityQueries.record(target, api))
  // How many events show: a UI-only count that "Ver mais" raises.
  const [shown, setShown] = useState(ACTIVITY_PAGE_SIZE)
  const events = (data ?? []).map((event) => describeEvent(event, target.type))

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 className="font-medium text-base" id={titleId}>
        {ACTIVITY_TITLE}
      </h2>

      {isPending ? (
        <p className="text-muted-foreground text-sm" role="status">
          {ACTIVITY_LOADING_MESSAGE}
        </p>
      ) : isError ? (
        <div className="flex items-center gap-2">
          <p className="text-destructive-foreground text-sm" role="alert">
            {ACTIVITY_LOAD_ERROR_MESSAGE}
          </p>
          <Button onClick={() => refetch()} size="xs" variant="outline">
            {ACTIVITY_RETRY_LABEL}
          </Button>
        </div>
      ) : events.length === 0 ? (
        <p className="text-muted-foreground text-sm">{ACTIVITY_EMPTY_MESSAGE}</p>
      ) : (
        <>
          <ol className="flex flex-col gap-3">
            {events.slice(0, shown).map((event) => (
              <EventItem event={event} key={event.id} />
            ))}
          </ol>
          {events.length > shown ? (
            <Button
              className="self-start"
              onClick={() => setShown((count) => count + ACTIVITY_PAGE_SIZE)}
              size="xs"
              variant="ghost"
            >
              {ACTIVITY_MORE_LABEL}
            </Button>
          ) : null}
        </>
      )}
    </section>
  )
}

/**
 * The activity trail of a task, an agenda entry or a note: who, when and which fields changed, newest first, with
 * pt-BR labels (AC-38); a document attached or removed shows with the document's name (AC-61). The read is a plain
 * query with its own loading and failure lines, so the group never blocks the page it sits in. A type that keeps no
 * trail (a document) renders nothing.
 */
export function ActivityRecordGroup({ target }: { target: ActivityTarget }) {
  if (!(ACTIVITY_SUBJECT_TYPES as readonly string[]).includes(target.type)) return null
  return <Trail target={target} />
}
