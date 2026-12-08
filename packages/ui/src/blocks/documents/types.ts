import type { CollectionPaginationButtonLabels } from '@tc96/ui/patterns/collection-pagination/components/collection-pagination'
import type {
  DataCollectionLoadLabels,
  DataCollectionLoadProps,
  DataCollectionPerson,
  DataCollectionSavedView,
  DataCollectionSavedViewLabels,
  DataCollectionSettingsToolbarLabels,
} from '../shared/collection/types'
import type { DocumentsViewSettingsSchema } from './documents-schema-ui'

export type DocumentsMode = 'gallery' | 'list' | 'table'

export type DocumentsKind = 'file' | 'link' | 'note' | 'page'

export type DocumentsType = 'audio' | 'document' | 'image' | 'link' | 'note' | 'video'

export type DocumentsView = 'all' | 'documents' | 'links' | 'media' | 'notes'

export type DocumentsAccess = 'private' | 'public' | 'shared'

export type DocumentsSort = 'name' | 'oldest'

export type DocumentsGroupBy = 'pinned' | 'type'

export type DocumentsPinnedGroup = 'pinned' | 'recent'

export type DocumentsPerson = DataCollectionPerson

export type DocumentsSavedView = DataCollectionSavedView

export type DocumentsTypeColors = Partial<Record<DocumentsType, string>>

export type DocumentsUpload = { progress: number; status: 'uploading' } | { error: string; status: 'failed' }

interface DocumentsRecordBase {
  access: DocumentsAccess
  canDelete?: boolean
  canEdit?: boolean
  createdAt: string
  createdById: string | null
  id: string
  linkedTo: string | null
  name: string
  pinned: boolean
}

export interface DocumentsFileRecord extends DocumentsRecordBase {
  contentType: string
  kind: 'file'
  previewUrl?: string | null
  size: string | null
  upload?: DocumentsUpload | null
}

export interface DocumentsLinkRecord extends DocumentsRecordBase {
  /** URL of the site icon, shown in place of the type icon on a row and a pinned card. */
  iconUrl?: string | null
  kind: 'link'
  /** URL of the preview image, shown on the gallery card in place of the type icon. */
  previewUrl?: string | null
  site?: string | null
  url: string
}

export interface DocumentsWrittenRecord extends DocumentsRecordBase {
  excerpt?: string | null
  kind: 'note' | 'page'
}

export type DocumentsRecord = DocumentsFileRecord | DocumentsLinkRecord | DocumentsWrittenRecord

export type DocumentsColumnId = 'access' | 'actions' | 'createdAt' | 'createdBy' | 'linkedTo' | 'name' | 'size' | 'type'

export interface DocumentsLabels extends DataCollectionLoadLabels, DataCollectionSettingsToolbarLabels {
  access: Record<DocumentsAccess, string>
  actionsFor: (name: string) => string
  allCreators: string
  allTypes: string
  clearSelection: string
  columns: Record<DocumentsColumnId, string>
  create: string
  createLink: string
  createNote: string
  createPage: string
  defaultSort: string
  delete: string
  download: string
  empty: Record<DocumentsView, string>
  emptyGroup: string
  filters: string
  group: string
  groupBy: string
  groupings: Record<DocumentsGroupBy, string>
  groupToggle: (group: string, collapsed: boolean) => string
  modes: Record<DocumentsMode, string>
  noCreator: string
  noDate: string
  noGrouping: string
  noLink: string
  noResult: string
  noSize: string
  open: string
  openRecord: (name: string) => string
  pageRange: (first: number, last: number, total: number) => string
  pagination: string
  paginationButtons: CollectionPaginationButtonLabels
  pin: string
  pinned: string
  pinnedGroups: Record<DocumentsPinnedGroup, string>
  rename: string
  savedViews: DataCollectionSavedViewLabels
  savePreference: string
  selectAll: string
  selectedCount: (count: number) => string
  selectionActions: string
  selectRecord: (name: string) => string
  share: string
  sort: string
  sortBy: string
  sorts: Record<DocumentsSort, string>
  types: Record<DocumentsType, string>
  unpin: string
  unpinRecord: (name: string) => string
  upload: string
  uploadFailed: string
  uploading: (progress: number) => string
  uploadProgress: (name: string) => string
  viewCountName: (label: string, count: number) => string
  viewList: string
  views: Record<DocumentsView, string>
}

type DocumentsLabelGroup =
  | 'access'
  | 'columns'
  | 'empty'
  | 'groupings'
  | 'modes'
  | 'paginationButtons'
  | 'pinnedGroups'
  | 'savedViews'
  | 'sorts'
  | 'types'
  | 'views'

export type DocumentsLabelsOverride = Partial<Omit<DocumentsLabels, DocumentsLabelGroup>> & {
  [TGroup in DocumentsLabelGroup]?: Partial<DocumentsLabels[TGroup]>
}

export interface DocumentsProps extends DataCollectionLoadProps {
  /** Extra classes merged into the root element. */
  className?: string
  /** Ids of the collapsed groups; the block keeps them locally when absent. */
  collapsedGroupIds?: string[]
  /** Id of the person the records are filtered by in Criado por; `null` means everyone. */
  creatorFilter?: string | null
  /** Record count of each view, shown next to the view name. */
  counts?: Partial<Record<DocumentsView, number>>
  /** Whether a filter is active; picks the no-result text instead of the empty one. */
  filtered?: boolean
  /** The grouping of the records; `null` means no grouping. The block keeps it locally when absent. */
  groupBy?: DocumentsGroupBy | null
  /** Texts the component shows; any key left out keeps its pt-BR default. */
  labels?: DocumentsLabelsOverride
  /** BCP 47 locale used to format dates and numbers. */
  locale?: string
  /** The active layout. The block keeps it locally when absent. */
  mode?: DocumentsMode
  /** Called with the ids of the selected records when the user runs the bulk delete action; the action shows only when set. */
  onBulkDelete?: (recordIds: string[]) => void
  /** Called with the ids of the selected files when the user runs the bulk download action; the action shows only when set. */
  onBulkDownload?: (recordIds: string[]) => void
  /** Called with the ids of the selected records when the user runs the bulk pin action; the action shows only when set. */
  onBulkPinnedChange?: (recordIds: string[], pinned: boolean) => void
  /** Called with the collapsed group ids when the user collapses or expands a group. */
  onCollapsedGroupIdsChange?: (groupIds: string[]) => void
  /** Called when the user chooses to create a link; the entry shows only when set. */
  onCreateLink?: () => void
  /** Called when the user chooses to create a note; the entry shows only when set. */
  onCreateNote?: () => void
  /** Called when the user chooses to create a page; the entry shows only when set. */
  onCreatePage?: () => void
  /** Called with the new creator id, or `null`, when the user changes the Criado por filter; the filter shows only when set. */
  onCreatorFilterChange?: (creatorId: string | null) => void
  /** Called with the id of the record the user deletes; Excluir shows only when set. */
  onDelete?: (recordId: string) => void
  /** Called with the id of the record the user downloads; Baixar shows only when set. */
  onDownload?: (recordId: string) => void
  /** Called with the new grouping when the user changes it. */
  onGroupByChange?: (groupBy: DocumentsGroupBy | null) => void
  /** Called with the new layout when the user changes it. */
  onModeChange?: (mode: DocumentsMode) => void
  /** Called with the record the user opens; rows and titles open only when set. */
  onOpen?: (recordId: string) => void
  /** Called with the new page when the user changes it. */
  onPageChange?: (page: number) => void
  /** Called with the new pinned when it changes. */
  onPinnedChange?: (recordId: string, pinned: boolean) => void
  /** Called with the id of the record the user renames; Renomear shows only when set. */
  onRename?: (recordId: string) => void
  /** Called when the user chooses to create a saved view; the action shows only when set. */
  onSavedViewCreate?: () => void
  /** Called when the user chooses to delete a saved view; the action shows only when set. */
  onSavedViewDelete?: (savedViewId: string) => void
  /** Called when the user chooses to duplicate a saved view; the action shows only when set. */
  onSavedViewDuplicate?: (savedViewId: string) => void
  /** Called when the user chooses to rename a saved view; the action shows only when set. */
  onSavedViewRename?: (savedViewId: string) => void
  /** Called when the user chooses to select a saved view; the action shows only when set. */
  onSavedViewSelect?: (savedViewId: string) => void
  /** Called when the user chooses to update a saved view; the action shows only when set. */
  onSavedViewUpdate?: () => void
  /** Called with the current settings when the user saves the preference; the action shows only when set. */
  onSavePreference?: () => void
  /** Called with the new selection when the user selects records; the select column shows only when set. */
  onSelectedIdsChange?: (recordIds: string[]) => void
  /** Called with the id of the record the user shares; Compartilhar shows only when set. */
  onShare?: (recordId: string) => void
  /** Called with the new sort when the user changes it. */
  onSortChange?: (sort: DocumentsSort | null) => void
  /** Called with the new type filter when the user changes it. */
  onTypeFilterChange?: (types: DocumentsType[]) => void
  /** Called with the files the user picked or dropped; the upload entry shows only when set. */
  onUpload?: (files: File[]) => void
  /** Called with the new view when the user changes it. */
  onViewChange?: (view: DocumentsView) => void
  /** Current page, starting at 1. */
  page?: number
  /** Number of pages. */
  pageCount?: number
  /** Records per page. */
  pageSize?: number
  /** People catalog for the owner, creator and avatar cells. */
  people?: DocumentsPerson[]
  /** Records of the pinned strip above the collection. */
  pinnedRecords?: DocumentsRecord[]
  /** The records of the current page, already filtered, sorted and in display order. */
  records: DocumentsRecord[]
  /** Id of the selected saved view; `null` means a base view. */
  savedViewId?: string | null
  /** The current settings differ from the selected saved view. */
  savedViewModified?: boolean
  /** Saved views listed after the base views. */
  savedViews?: DocumentsSavedView[]
  /** Shows skeleton rows in the saved view list while it loads. */
  savedViewsLoading?: boolean
  /** A saved view change is in flight; its actions show a pending state. */
  savedViewsPending?: boolean
  /** Ids of the selected records; the block keeps them locally when absent. */
  selectedIds?: string[]
  /** The active sort; `null` means the default order. The block keeps it locally when absent. */
  sort?: DocumentsSort | null
  /** IANA time zone dates are shown in; defaults to the viewer zone. */
  timeZone?: string
  /** Total number of records across every page. */
  total?: number
  /** Tone of each document type. */
  typeColors?: DocumentsTypeColors
  /** The active type filter. */
  typeFilter?: DocumentsType[]
  /**
   * The Exibição menu as data; defaults to a schema built from `labels`. A
   * custom schema must keep the modes `table`, `list` and `gallery` and the
   * item ids `sort` (Ordenar), `groupBy` (Agrupar), `type` and `creator` (the
   * filters); the block maps them to `sort`, `groupBy`, `typeFilter` and
   * `creatorFilter` and supplies their options. With a custom schema, `labels`
   * no longer shape the menu texts. Spread `documentsViewSettingsSchema` to
   * change only some of it.
   */
  viewSettingsSchema?: DocumentsViewSettingsSchema
  /** File types the upload accepts. */
  uploadAccept?: string
  /** The selected view. The block keeps it locally when absent. */
  view?: DocumentsView
}
