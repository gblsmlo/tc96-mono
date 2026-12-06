import { PushPinIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { IconFrame, type IconFrameSize, iconFrameStyle } from '@tc96/ui/icon-frame'
import { Progress } from '@tc96/ui/progress'
import { DataDate, DataOwner, DataSelect } from '../shared/properties/data-properties'
import type { DataPropertyVariant } from '../shared/properties/types'
import {
  documentsAccesses,
  documentsAccessIcons,
  documentsTypeIcons,
  documentsTypeOf,
  documentsTypes,
} from './documents-options'
import type { DocumentsLabels, DocumentsPerson, DocumentsRecord, DocumentsTypeColors, DocumentsUpload } from './types'

export interface DocumentsFieldContext {
  labels: DocumentsLabels
  locale: string
  onDelete?: (recordId: string) => void
  onDownload?: (recordId: string) => void
  onOpen?: (recordId: string) => void
  onPinnedChange?: (recordId: string, pinned: boolean) => void
  onRename?: (recordId: string) => void
  onSelectedChange?: (recordId: string, selected: boolean) => void
  onShare?: (recordId: string) => void
  people: readonly DocumentsPerson[]
  selectedIds: ReadonlySet<string>
  timeZone: string
  typeColors?: DocumentsTypeColors
}

interface FieldProps {
  context: DocumentsFieldContext
  item: DocumentsRecord
  variant?: DataPropertyVariant
}

export const documentsUploadOf = (item: DocumentsRecord): DocumentsUpload | null =>
  item.kind === 'file' ? (item.upload ?? null) : null

export const documentsOpens = (item: DocumentsRecord) => documentsUploadOf(item) === null

/** Renders the type icon of a `Documents` record. Takes prepared values and never fetches. */
export function DocumentsTypeIcon({
  context,
  item,
  size,
}: FieldProps & {
  /** Size of the frame; without it the icon renders as a 16px glyph with no frame, as on a row. */
  size?: IconFrameSize
}) {
  const type = documentsTypeOf(item)
  const TypeIcon = documentsTypeIcons[type]
  if (!size && item.kind === 'link' && item.iconUrl)
    return (
      <img
        alt=""
        className="size-4 shrink-0"
        data-slot="documents-site-icon"
        loading="lazy"
        referrerPolicy="no-referrer"
        src={item.iconUrl}
      />
    )
  if (!size)
    return (
      <TypeIcon
        aria-hidden="true"
        className="size-4 shrink-0"
        data-type={type}
        style={iconFrameStyle(context.typeColors?.[type], 'plain')}
      />
    )
  return (
    <IconFrame color={context.typeColors?.[type]} data-type={type} shape="rounded" size={size}>
      <TypeIcon aria-hidden="true" />
    </IconFrame>
  )
}

/** Renders the pinned badge of a `Documents` record. Takes prepared values and never fetches. */
export function DocumentsPinnedBadge({ context, item }: FieldProps) {
  if (!item.pinned) return null
  return (
    <span
      aria-label={context.labels.pinned}
      className="absolute end-2 top-2 inline-flex"
      data-slot="documents-pinned-badge"
      role="img"
    >
      <IconFrame shape="circle" size="xs">
        <PushPinIcon aria-hidden="true" weight="fill" />
      </IconFrame>
    </span>
  )
}

/** Renders the shared mark of a `Documents` record on a card, only while it is shared. Takes prepared values and never fetches. */
export function DocumentsSharedMark({ context, item }: FieldProps) {
  if (item.access !== 'shared') return null
  const SharedIcon = documentsAccessIcons.shared
  return (
    <span
      aria-label={context.labels.access.shared}
      className="inline-flex shrink-0 text-muted-foreground"
      data-slot="documents-shared-mark"
      role="img"
    >
      <SharedIcon aria-hidden="true" className="size-3.5" />
    </span>
  )
}

/** Renders the pinned mark of a `Documents` record. Takes prepared values and never fetches. */
export function DocumentsPinnedMark({ context, item }: FieldProps) {
  if (!item.pinned) return null
  return (
    <span
      aria-label={context.labels.pinned}
      className="inline-flex shrink-0 text-muted-foreground"
      data-slot="documents-pinned"
      role="img"
    >
      <PushPinIcon aria-hidden="true" className="size-3.5" />
    </span>
  )
}

/** Renders the upload state part of `Documents`. Takes prepared data through props; it never fetches or persists. */
export function DocumentsUploadState({ context, item }: FieldProps) {
  const upload = documentsUploadOf(item)
  const { labels } = context
  if (!upload) return null
  if (upload.status === 'failed')
    return (
      <span
        className="flex min-w-0 items-center gap-1.5 text-destructive-foreground"
        data-slot="documents-upload"
        data-status="failed"
      >
        <span aria-label={labels.uploadFailed} className="inline-flex shrink-0" role="img">
          <WarningCircleIcon aria-hidden="true" className="size-3.5" />
        </span>
        <span className="min-w-0 truncate">{upload.error}</span>
      </span>
    )
  const progress = Math.min(100, Math.max(0, Math.round(upload.progress)))
  return (
    <span
      className="flex min-w-0 items-center gap-2 text-muted-foreground tabular-nums"
      data-slot="documents-upload"
      data-status="uploading"
    >
      <Progress aria-label={labels.uploadProgress(item.name)} className="w-32 shrink-0" value={progress} />
      <span className="whitespace-nowrap">{labels.uploading(progress)}</span>
    </span>
  )
}

/** Renders the name value of a `Documents` record as a property display. Takes prepared values; it never fetches or edits them. */
export function DocumentsNameField({ context, item }: FieldProps) {
  return (
    <span className="flex min-w-56 max-w-96 items-center gap-2">
      <DocumentsTypeIcon context={context} item={item} />
      <span className="grid min-w-0 gap-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 truncate font-medium">{item.name}</span>
          <DocumentsPinnedMark context={context} item={item} />
        </span>
        <DocumentsUploadState context={context} item={item} />
      </span>
    </span>
  )
}

/** Renders the type value of a `Documents` record as a property display. Takes prepared values; it never fetches or edits them. */
export function DocumentsTypeField({ context, item, variant }: FieldProps) {
  const { labels } = context
  return (
    <DataSelect
      ariaLabel={labels.columns.type}
      options={documentsTypes.map((type) => ({
        icon: documentsTypeIcons[type],
        label: labels.types[type],
        tone: 'neutral' as const,
        value: type,
      }))}
      value={documentsTypeOf(item)}
      variant={variant}
    />
  )
}

/** Renders the access value of a `Documents` record as a property display. Takes prepared values; it never fetches or edits them. */
export function DocumentsAccessField({ context, item, variant }: FieldProps) {
  const { labels } = context
  return (
    <DataSelect
      ariaLabel={labels.columns.access}
      options={documentsAccesses.map((access) => ({
        icon: documentsAccessIcons[access],
        label: labels.access[access],
        tone: 'neutral' as const,
        value: access,
      }))}
      value={item.access}
      variant={variant}
    />
  )
}

/** Renders the created by value of a `Documents` record as a property display. Takes prepared values; it never fetches or edits them. */
export function DocumentsCreatedByField({
  avatarOnly,
  context,
  item,
  variant,
}: FieldProps & {
  /** Shows only the avatar, without the name. */
  avatarOnly?: boolean
}) {
  const { labels, people } = context
  return (
    <DataOwner
      ariaLabel={labels.columns.createdBy}
      avatarOnly={avatarOnly}
      owners={people}
      placeholder={labels.noCreator}
      value={item.createdById}
      variant={variant}
    />
  )
}

/** Renders the created at value of a `Documents` record as a property display. Takes prepared values; it never fetches or edits them. */
export function DocumentsCreatedAtField({ context, item, variant }: FieldProps) {
  const { labels, locale, timeZone } = context
  return (
    <DataDate
      ariaLabel={labels.columns.createdAt}
      fallback={labels.noDate}
      locale={locale}
      timeZone={timeZone}
      value={item.createdAt}
      variant={variant}
    />
  )
}

export const documentsSizeOf = (item: DocumentsRecord) => (item.kind === 'file' ? item.size : null)

/** Renders the size value of a `Documents` record as a property display. Takes prepared values; it never fetches or edits them. */
export function DocumentsSizeField({ context, item }: FieldProps) {
  const size = documentsSizeOf(item)
  return (
    <span className={size ? 'whitespace-nowrap tabular-nums' : 'whitespace-nowrap text-muted-foreground'}>
      {size ?? context.labels.noSize}
    </span>
  )
}

/** Renders the linked to value of a `Documents` record as a property display. Takes prepared values; it never fetches or edits them. */
export function DocumentsLinkedToField({ context, item }: FieldProps) {
  return (
    <span className={item.linkedTo ? 'block max-w-64 truncate' : 'block text-muted-foreground'}>
      {item.linkedTo ?? context.labels.noLink}
    </span>
  )
}
