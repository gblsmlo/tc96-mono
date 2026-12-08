import { Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from '@tc96/ui/card'
import {
  DataCollectionCaption,
  type DataCollectionListColumn,
  DataCollectionListField,
  DataCollectionListRow,
} from '../shared/collection/data-collection-record-parts'
import {
  DocumentsAccessField,
  DocumentsCreatedAtField,
  DocumentsCreatedByField,
  type DocumentsFieldContext,
  DocumentsPinnedBadge,
  DocumentsPinnedMark,
  DocumentsSharedMark,
  DocumentsTypeIcon,
  DocumentsUploadState,
  documentsOpens,
  documentsUploadOf,
} from './documents-fields'
import { DocumentsRowActions, documentsRowActionsOf } from './documents-row-actions'
import type { DocumentsRecord } from './types'

export const documentsOpenTrigger =
  'max-w-full truncate text-start outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset'

const detailOf = (item: DocumentsRecord): string | null | undefined => {
  if (item.kind === 'file') return item.size
  if (item.kind === 'link') return item.site ?? item.url
  return item.excerpt
}

const documentsListFieldWidth = {
  access: 'w-32',
  createdAt: 'w-28',
  createdBy: 'w-24',
} as const

/** The trailing columns of a list row, with the width class of each field. */
export const documentsListColumns = (labels: DocumentsFieldContext['labels']): DataCollectionListColumn[] => [
  {
    className: documentsListFieldWidth.access,
    id: 'access',
    label: labels.columns.access,
  },
  {
    className: documentsListFieldWidth.createdAt,
    id: 'createdAt',
    label: labels.columns.createdAt,
  },
  {
    className: documentsListFieldWidth.createdBy,
    id: 'createdBy',
    label: labels.columns.createdBy,
  },
]

export const renderDocumentsListRow = (context: DocumentsFieldContext) => (item: DocumentsRecord) => {
  const { labels, onOpen, onSelectedChange, selectedIds } = context
  const detail = detailOf(item)
  const hasUpload = documentsUploadOf(item) !== null
  return (
    <DataCollectionListRow
      actions={
        documentsRowActionsOf(context, item).length > 0 ? (
          <DocumentsRowActions context={context} item={item} />
        ) : undefined
      }
      caption={[...(detail ? [detail] : []), ...(item.linkedTo ? [item.linkedTo] : [])]}
      fields={
        hasUpload ? (
          <DocumentsUploadState context={context} item={item} />
        ) : (
          <>
            <DataCollectionListField className={documentsListFieldWidth.access} columnId="access">
              <DocumentsAccessField context={context} item={item} />
            </DataCollectionListField>
            <DataCollectionListField className={documentsListFieldWidth.createdAt} columnId="createdAt">
              <DocumentsCreatedAtField context={context} item={item} />
            </DataCollectionListField>
            <DataCollectionListField className={documentsListFieldWidth.createdBy} columnId="createdBy">
              <DocumentsCreatedByField avatarOnly context={context} item={item} />
            </DataCollectionListField>
          </>
        )
      }
      icon={<DocumentsTypeIcon context={context} item={item} />}
      mark={item.pinned ? <DocumentsPinnedMark context={context} item={item} /> : undefined}
      onOpen={onOpen && documentsOpens(item) ? () => onOpen(item.id) : undefined}
      openLabel={labels.openRecord(item.name)}
      selection={
        onSelectedChange
          ? {
              checked: selectedIds.has(item.id),
              label: labels.selectRecord(item.name),
              onCheckedChange: (checked) => onSelectedChange(item.id, checked),
            }
          : undefined
      }
      title={item.name}
    />
  )
}

export const renderDocumentsGalleryCard = (context: DocumentsFieldContext) => (item: DocumentsRecord) => {
  const { labels, onOpen } = context
  const detail = detailOf(item)
  const hasUpload = documentsUploadOf(item) !== null
  return (
    <Card
      className="h-full min-h-52 overflow-hidden"
      data-slot="documents-card"
      render={<article aria-label={item.name} />}
    >
      <div
        className="relative flex aspect-video shrink-0 items-center justify-center overflow-hidden bg-muted"
        data-slot="documents-preview"
      >
        {(item.kind === 'file' || item.kind === 'link') && item.previewUrl ? (
          <img alt="" className="size-full object-cover" loading="lazy" src={item.previewUrl} />
        ) : (
          <DocumentsTypeIcon context={context} item={item} size="xl" />
        )}
        <DocumentsPinnedBadge context={context} item={item} />
      </div>
      <CardHeader className="gap-1 p-4">
        <CardTitle className="flex min-w-0 items-center gap-1 text-sm leading-5" render={(props) => <h3 {...props} />}>
          {onOpen && documentsOpens(item) ? (
            <button
              aria-label={labels.openRecord(item.name)}
              className="min-w-0 truncate text-start outline-none after:absolute after:inset-0 focus-visible:underline"
              onClick={() => onOpen(item.id)}
              type="button"
            >
              {item.name}
            </button>
          ) : (
            <span className="min-w-0 truncate">{item.name}</span>
          )}
        </CardTitle>
        <CardDescription className="flex min-w-0 items-center gap-1 tabular-nums">
          <DocumentsSharedMark context={context} item={item} />
          <span className="truncate">
            <DataCollectionCaption parts={[...(detail ? [detail] : []), ...(item.linkedTo ? [item.linkedTo] : [])]} />
          </span>
        </CardDescription>
        {documentsRowActionsOf(context, item).length > 0 ? (
          <CardAction className="relative z-10">
            <DocumentsRowActions context={context} item={item} />
          </CardAction>
        ) : null}
      </CardHeader>
      <CardFooter className="mt-auto justify-between gap-3 px-4 pt-0 pb-4">
        {hasUpload ? (
          <DocumentsUploadState context={context} item={item} />
        ) : (
          <>
            <DocumentsCreatedByField context={context} item={item} />
            <DocumentsCreatedAtField context={context} item={item} />
          </>
        )}
      </CardFooter>
    </Card>
  )
}
