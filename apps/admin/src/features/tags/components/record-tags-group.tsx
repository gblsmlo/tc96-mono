import { useQuery } from '@tanstack/react-query'
import { MAX_TAGS_PER_RECORD } from '@tc96/tags/contract/query'
import { TAGGABLE_RECORD_TYPES } from '@tc96/records/contract/query'
import { Button } from '@tc96/ui/button'
import { useId } from 'react'
import { problemMessage, toProblem } from '../../core'
import { useRecordTagsApi } from '../api/record-tags-api'
import { recordTagsQueries } from '../api/record-tags-queries'
import { useSetRecordTags } from '../api/use-set-record-tags'
import {
  RECORD_TAGS_APPLIED_LABEL,
  RECORD_TAGS_CATALOG_EMPTY_MESSAGE,
  RECORD_TAGS_EMPTY_MESSAGE,
  RECORD_TAGS_LIMIT_MESSAGE,
  RECORD_TAGS_LOAD_ERROR_MESSAGE,
  RECORD_TAGS_LOADING_MESSAGE,
  RECORD_TAGS_RETRY_LABEL,
  RECORD_TAGS_TITLE,
  recordTagMessages,
} from '../config/messages'
import type { RecordTagsTarget } from '../lib/target'
import { TagSwatch } from './tag-swatch'

function Picker({ target }: { target: RecordTagsTarget }) {
  const api = useRecordTagsApi()
  const titleId = useId()
  const catalog = useQuery(recordTagsQueries.catalog(api))
  const current = useQuery(recordTagsQueries.record(target, api))
  const setTags = useSetRecordTags(target)

  const selected = current.data ?? []
  const selectedIds = new Set(selected.map((tag) => tag.id))
  const atLimit = selectedIds.size >= MAX_TAGS_PER_RECORD

  // The whole set goes to the api on each pick; the checkboxes are the cache's, so they show what the api now holds.
  const toggle = (tagId: number) => {
    const next = new Set(selectedIds)
    if (!next.delete(tagId)) next.add(tagId)
    setTags.mutate([...next])
  }

  const isPending = catalog.isPending || current.isPending
  const isError = catalog.isError || current.isError

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 className="font-medium text-base" id={titleId}>
        {RECORD_TAGS_TITLE}
      </h2>

      {isPending ? (
        <p className="text-muted-foreground text-sm" role="status">
          {RECORD_TAGS_LOADING_MESSAGE}
        </p>
      ) : isError ? (
        <div className="flex items-center gap-2">
          <p className="text-destructive-foreground text-sm" role="alert">
            {RECORD_TAGS_LOAD_ERROR_MESSAGE}
          </p>
          <Button
            onClick={() => {
              catalog.refetch()
              current.refetch()
            }}
            size="xs"
            variant="outline"
          >
            {RECORD_TAGS_RETRY_LABEL}
          </Button>
        </div>
      ) : (
        <>
          {selected.length === 0 ? (
            <p className="text-muted-foreground text-sm">{RECORD_TAGS_EMPTY_MESSAGE}</p>
          ) : (
            <ul aria-label={RECORD_TAGS_APPLIED_LABEL} className="flex flex-wrap gap-2">
              {selected.map((tag) => (
                <li
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-sm"
                  key={tag.id}
                >
                  <TagSwatch color={tag.color} />
                  {tag.name}
                </li>
              ))}
            </ul>
          )}

          {(catalog.data ?? []).length === 0 ? (
            <p className="text-muted-foreground text-sm">{RECORD_TAGS_CATALOG_EMPTY_MESSAGE}</p>
          ) : (
            <fieldset className="flex flex-col gap-1.5" disabled={setTags.isPending}>
              <legend className="sr-only">{RECORD_TAGS_TITLE}</legend>
              {(catalog.data ?? []).map((tag) => {
                const checked = selectedIds.has(tag.id)
                return (
                  <label className="flex items-center gap-2 text-sm" key={tag.id}>
                    <input
                      checked={checked}
                      className="size-4 accent-primary"
                      disabled={!checked && atLimit}
                      onChange={() => toggle(tag.id)}
                      type="checkbox"
                    />
                    <TagSwatch color={tag.color} />
                    {tag.name}
                  </label>
                )
              })}
            </fieldset>
          )}
          {atLimit ? <p className="text-muted-foreground text-sm">{RECORD_TAGS_LIMIT_MESSAGE}</p> : null}
        </>
      )}

      {setTags.isError ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {problemMessage(toProblem(setTags.error), recordTagMessages)}
        </p>
      ) : null}
    </section>
  )
}

/**
 * The tags picker of a task or an agenda entry: the workspace's catalog as checkboxes, and the tags the record carries
 * (AC-41). Each pick sends the whole set of ids and the group shows the set the api answers. Notes and documents take
 * no tag, so a target of any other type renders nothing. The reads are plain queries with their own loading and
 * failure lines, so the group never blocks the page it sits in.
 */
export function RecordTagsGroup({ target }: { target: RecordTagsTarget }) {
  if (!(TAGGABLE_RECORD_TYPES as readonly string[]).includes(target.type)) return null
  return <Picker target={target} />
}
