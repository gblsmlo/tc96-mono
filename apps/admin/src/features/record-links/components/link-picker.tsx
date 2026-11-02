import { useQuery } from '@tanstack/react-query'
import type { RecordLinkResponse } from '@tc96/links/contract'
import { LINKABLE_TYPES } from '@tc96/records/contract/query'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import { useDeferredValue, useId, useState } from 'react'
import { problemMessage, toProblem } from '../../core'
import { useRecordLinksApi } from '../api/record-links-api'
import { recordLinksQueries } from '../api/record-links-queries'
import { useCreateRecordLink } from '../api/use-record-link-mutations'
import {
  linkMessages,
  linkOptionLabel,
  linkTypeLabels,
  PICKER_EMPTY_MESSAGE,
  PICKER_ERROR_MESSAGE,
  PICKER_LOADING_MESSAGE,
  PICKER_SEARCH_LABEL,
  PICKER_TYPE_LABEL,
} from '../config/messages'
import type { LinkCandidate, LinkTarget } from '../lib/target'

type LinkPickerProps = {
  /** The record the new link hangs on. */
  target: LinkTarget
  /** What it is already linked to: those, and the record itself, are not offered again. */
  links: RecordLinkResponse[]
  /** Called once a link is made, so the group can close the picker. */
  onLinked?: () => void
}

const isLinkType = (value: string): value is LinkTarget['type'] => (LINKABLE_TYPES as readonly string[]).includes(value)

/**
 * Finds a task or an agenda entry and links the group's record to it (AC-42). The type and the text are UI state; the
 * candidates are a query keyed by both. A refusal (a duplicate, a record that vanished) is a pt-BR line, never the
 * api's English title.
 */
export function LinkPicker({ target, links, onLinked }: LinkPickerProps) {
  const api = useRecordLinksApi()
  const typeId = useId()
  const searchId = useId()
  const [type, setType] = useState<LinkTarget['type']>(LINKABLE_TYPES[0])
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search.trim())
  const candidates = useQuery(recordLinksQueries.candidates(type, deferredSearch, api))
  const create = useCreateRecordLink(target)

  const taken = (candidate: LinkCandidate) =>
    (candidate.type === target.type && candidate.id === target.id) ||
    links.some((link) => link.other.type === candidate.type && link.other.id === candidate.id)
  const options = (candidates.data ?? []).filter((candidate) => !taken(candidate))

  const link = async (candidate: LinkCandidate) => {
    try {
      await create.mutateAsync({ type: candidate.type, id: candidate.id })
      onLinked?.()
    } catch {
      // Shown from `create.error` below.
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label className="font-medium text-sm" htmlFor={typeId}>
            {PICKER_TYPE_LABEL}
          </label>
          <select
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 sm:h-8"
            id={typeId}
            onChange={(event) => {
              const next = event.currentTarget.value
              if (isLinkType(next)) setType(next)
            }}
            value={type}
          >
            {LINKABLE_TYPES.map((value) => (
              <option key={value} value={value}>
                {linkTypeLabels[value]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <label className="font-medium text-sm" htmlFor={searchId}>
            {PICKER_SEARCH_LABEL}
          </label>
          <Input id={searchId} onChange={(event) => setSearch(event.currentTarget.value)} value={search} />
        </div>
      </div>

      {candidates.isPending ? (
        <p className="text-muted-foreground text-sm" role="status">
          {PICKER_LOADING_MESSAGE}
        </p>
      ) : candidates.isError ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {PICKER_ERROR_MESSAGE}
        </p>
      ) : options.length === 0 ? (
        <p className="text-muted-foreground text-sm">{PICKER_EMPTY_MESSAGE}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {options.map((candidate) => (
            <li className="flex items-center justify-between gap-2" key={`${candidate.type}-${candidate.id}`}>
              <span className="min-w-0 truncate text-sm">{candidate.title}</span>
              <Button
                aria-label={linkOptionLabel(candidate.title)}
                disabled={create.isPending}
                onClick={() => link(candidate)}
                size="xs"
                variant="outline"
              >
                Vincular
              </Button>
            </li>
          ))}
        </ul>
      )}

      {create.isError ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {problemMessage(toProblem(create.error), linkMessages)}
        </p>
      ) : null}
    </div>
  )
}
