import {
  FileTextIcon,
  GlobeIcon,
  type Icon,
  ImageIcon,
  LinkSimpleIcon,
  LockSimpleIcon,
  MusicNotesIcon,
  NotePencilIcon,
  SquaresFourIcon,
  UsersIcon,
  VideoIcon,
} from '@phosphor-icons/react'
import type {
  DocumentsAccess,
  DocumentsGroupBy,
  DocumentsMode,
  DocumentsRecord,
  DocumentsSort,
  DocumentsType,
  DocumentsView,
} from './types'

export const documentsModes: readonly DocumentsMode[] = ['table', 'list', 'gallery']

export const documentsViews: readonly DocumentsView[] = ['all', 'notes', 'documents', 'links', 'media']

export const documentsTypes: readonly DocumentsType[] = ['note', 'document', 'link', 'image', 'video', 'audio']

export const documentsViewTypes: Readonly<Record<DocumentsView, readonly DocumentsType[]>> = {
  all: [],
  documents: ['document'],
  links: ['link'],
  media: ['image', 'video', 'audio'],
  notes: ['note'],
}

export const documentsAccesses: readonly DocumentsAccess[] = ['private', 'shared', 'public']

export const documentsSorts: readonly DocumentsSort[] = ['name', 'oldest']

export const documentsGroupings: readonly DocumentsGroupBy[] = ['pinned', 'type']

export const documentsTypeIcons: Record<DocumentsType, Icon> = {
  audio: MusicNotesIcon,
  document: FileTextIcon,
  image: ImageIcon,
  link: LinkSimpleIcon,
  note: NotePencilIcon,
  video: VideoIcon,
}

export const documentsViewIcons: Record<DocumentsView, Icon> = {
  all: SquaresFourIcon,
  documents: FileTextIcon,
  links: LinkSimpleIcon,
  media: ImageIcon,
  notes: NotePencilIcon,
}

export const documentsAccessIcons: Record<DocumentsAccess, Icon> = {
  private: LockSimpleIcon,
  public: GlobeIcon,
  shared: UsersIcon,
}

const mediaTypes = ['image', 'video', 'audio'] as const

export function documentsTypeOf(record: DocumentsRecord): DocumentsType {
  if (record.kind === 'link') return 'link'
  if (record.kind !== 'file') return record.kind === 'note' ? 'note' : 'document'
  const family = record.contentType.split('/')[0]
  return mediaTypes.find((type) => type === family) ?? 'document'
}
